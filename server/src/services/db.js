import mongoose from 'mongoose';

let connectionState = 'disconnected';

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    connectionState = 'memory-only';
    console.log('[db] MONGODB_URI not set; using in-memory TTL cache fallback.');
    return { connected: false, mode: 'memory' };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    connectionState = 'connected';
    console.log('[db] Connected to MongoDB Atlas.');
    return { connected: true, mode: 'mongodb' };
  } catch (err) {
    connectionState = 'memory-fallback';
    console.warn('[db] MongoDB connection failed; using in-memory TTL cache fallback:', err.message);
    return { connected: false, mode: 'memory', error: err.message };
  }
}

export function getDbStatus() {
  return {
    state: connectionState,
    readyState: mongoose.connection.readyState,
  };
}
