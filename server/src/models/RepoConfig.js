import mongoose from 'mongoose';

const repoConfigSchema = new mongoose.Schema(
  {
    repoFullName: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      index: true,
    },
    minDescriptionLength: {
      type: Number,
      default: 60,
      min: 0,
      max: 500,
    },
    requireLinkedIssue: {
      type: Boolean,
      default: true,
    },
    requireTests: {
      type: Boolean,
      default: true,
    },
    requireDocsCheck: {
      type: Boolean,
      default: true,
    },
    pathways: {
      type: [String],
      default: ['general'],
    },
  },
  {
    timestamps: true,
  }
);

export const RepoConfig =
  mongoose.models.RepoConfig || mongoose.model('RepoConfig', repoConfigSchema);

export const DEFAULT_REPO_RULES = {
  minDescriptionLength: 60,
  requireLinkedIssue: true,
  requireTests: true,
  requireDocsCheck: true,
  pathways: ['general'],
};

// In-memory fallback map when MongoDB Atlas is not connected.
const memoryConfigs = new Map();

export async function getRepoConfig(repoFullName) {
  const key = String(repoFullName || '').trim().toLowerCase();
  if (!key) return { ...DEFAULT_REPO_RULES };

  if (mongoose.connection.readyState === 1) {
    try {
      const doc = await RepoConfig.findOne({ repoFullName: key }).lean();
      if (doc) {
        return {
          repoFullName: doc.repoFullName,
          minDescriptionLength: doc.minDescriptionLength,
          requireLinkedIssue: doc.requireLinkedIssue,
          requireTests: doc.requireTests,
          requireDocsCheck: doc.requireDocsCheck,
          pathways: Array.isArray(doc.pathways) ? doc.pathways : ['general'],
          storage: 'mongodb',
        };
      }
    } catch (err) {
      console.warn('[repo-config] MongoDB read failed, using memory:', err.message);
    }
  }

  const mem = memoryConfigs.get(key);
  if (mem) return { ...mem, storage: 'memory' };
  return { repoFullName: key, ...DEFAULT_REPO_RULES, storage: 'default' };
}

export async function saveRepoConfig(repoFullName, patch = {}) {
  const key = String(repoFullName || '').trim().toLowerCase();
  const next = {
    repoFullName: key,
    minDescriptionLength: Number.isFinite(Number(patch.minDescriptionLength))
      ? Math.max(0, Math.min(500, Number(patch.minDescriptionLength)))
      : DEFAULT_REPO_RULES.minDescriptionLength,
    requireLinkedIssue: typeof patch.requireLinkedIssue === 'boolean'
      ? patch.requireLinkedIssue
      : DEFAULT_REPO_RULES.requireLinkedIssue,
    requireTests: typeof patch.requireTests === 'boolean'
      ? patch.requireTests
      : DEFAULT_REPO_RULES.requireTests,
    requireDocsCheck: typeof patch.requireDocsCheck === 'boolean'
      ? patch.requireDocsCheck
      : DEFAULT_REPO_RULES.requireDocsCheck,
    pathways: Array.isArray(patch.pathways) && patch.pathways.length > 0
      ? patch.pathways.map((p) => String(p).trim().toLowerCase()).slice(0, 7)
      : ['general'],
  };

  memoryConfigs.set(key, next);

  if (mongoose.connection.readyState === 1) {
    try {
      await RepoConfig.findOneAndUpdate({ repoFullName: key }, next, { upsert: true, new: true });
      return { ...next, storage: 'mongodb' };
    } catch (err) {
      console.warn('[repo-config] MongoDB write failed, saved in memory:', err.message);
    }
  }

  return { ...next, storage: 'memory' };
}
