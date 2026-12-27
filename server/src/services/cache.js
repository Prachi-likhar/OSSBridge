import mongoose from 'mongoose';
import { CacheEntry } from '../models/CacheEntry.js';

const memoryCache = new Map();
const DEFAULT_TTL_SECONDS = Number(process.env.CACHE_TTL_SECONDS || 900);

function getTtlMs(ttlSeconds) {
  const seconds = Number.isFinite(ttlSeconds) && ttlSeconds > 0 ? ttlSeconds : DEFAULT_TTL_SECONDS;
  return seconds * 1000;
}

export async function getCached(key) {
  const now = Date.now();

  if (mongoose.connection.readyState === 1) {
    try {
      const doc = await CacheEntry.findOne({ key, expiresAt: { $gt: new Date(now) } }).lean();
      if (doc) {
        return { hit: true, source: 'mongodb', value: doc.value };
      }
    } catch (err) {
      console.warn('[cache] MongoDB read failed, checking memory:', err.message);
    }
  }

  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > now) {
    return { hit: true, source: 'memory', value: mem.value };
  }
  if (mem) {
    memoryCache.delete(key);
  }

  return { hit: false, source: null, value: null };
}

export async function setCached(key, namespace, value, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const expiresAtMs = Date.now() + getTtlMs(ttlSeconds);

  // Keep memory cache bounded so long-running hackathon servers stay light.
  if (memoryCache.size > 200) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, { value, expiresAt: expiresAtMs });

  if (mongoose.connection.readyState === 1) {
    try {
      await CacheEntry.findOneAndUpdate(
        { key },
        {
          key,
          namespace,
          value,
          expiresAt: new Date(expiresAtMs),
        },
        { upsert: true, new: true }
      );
    } catch (err) {
      console.warn('[cache] MongoDB write failed:', err.message);
    }
  }
}

export async function withCache(key, namespace, fetcher, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const cached = await getCached(key);
  if (cached.hit) {
    return { data: cached.value, cached: true, cacheSource: cached.source };
  }

  const data = await fetcher();
  await setCached(key, namespace, data, ttlSeconds);
  return { data, cached: false, cacheSource: 'live' };
}
