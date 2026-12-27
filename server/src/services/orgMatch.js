import { SEEDED_ORGS } from '../data/seededOrgs.js';
import { withCache } from './cache.js';
import { githubRequest, normalizeIssue } from './github.js';

const CATALOG_CACHE_KEY = 'org-match:seeded-catalog:v1';
const CATALOG_TTL_SECONDS = 3600; // 1 hour
const ISSUES_TTL_SECONDS = 1800; // 30 minutes

const ALIAS_MAP = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  doc: 'documentation',
  docs: 'documentation',
  md: 'markdown',
  ml: 'machine-learning',
  ai: 'machine-learning',
  frontend: 'web',
  backend: 'api',
  canvas: 'graphics',
  viz: 'visualization',
  math: 'mathematics',
  tests: 'testing',
  test: 'testing',
};

function tokenizeInput(raw = '') {
  const parts = raw
    .toLowerCase()
    .split(/[,;/\n\s]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);

  const normalized = new Set();
  for (const part of parts) {
    normalized.add(part);
    if (ALIAS_MAP[part]) {
      normalized.add(ALIAS_MAP[part]);
    }
  }
  return Array.from(normalized);
}

function normalizeTag(tag = '') {
  return String(tag).trim().toLowerCase();
}

async function fetchSingleRepoMetadata(entry) {
  const data = await githubRequest(`/repos/${entry.login}/${entry.starterRepo}`, { allow404: true });
  if (!data) return null;

  return {
    orgLogin: data.owner?.login || entry.login,
    orgUrl: data.owner?.html_url || `https://github.com/${entry.login}`,
    repoFullName: data.full_name || `${entry.login}/${entry.starterRepo}`,
    repoName: data.name || entry.starterRepo,
    repoUrl: data.html_url || `https://github.com/${entry.login}/${entry.starterRepo}`,
    description: data.description || '',
    language: data.language || '',
    topics: Array.isArray(data.topics) ? data.topics.slice(0, 12) : [],
    stargazersCount: data.stargazers_count || 0,
    openIssuesCount: data.open_issues_count || 0,
  };
}

async function fetchSeededCatalog() {
  const results = [];
  const batchSize = 5;
  let rateLimitedError = null;

  // Fetch in small batches to avoid bursting GitHub API.
  // Using only /repos/{owner}/{repo} keeps unauthenticated usage to 15 requests total, cached for 1 hour.
  for (let i = 0; i < SEEDED_ORGS.length; i += batchSize) {
    const batch = SEEDED_ORGS.slice(i, i + batchSize);
    const settled = await Promise.allSettled(batch.map(fetchSingleRepoMetadata));

    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value) {
        results.push(item.value);
      } else if (item.status === 'rejected' && item.reason?.status === 429) {
        rateLimitedError = item.reason;
      }
    }

    if (rateLimitedError) break;
  }

  if (results.length === 0 && rateLimitedError) {
    throw rateLimitedError;
  }

  if (results.length === 0) {
    const err = new Error('Could not fetch seeded organisations from the GitHub API right now.');
    err.status = 502;
    throw err;
  }

  return results;
}

async function fetchBeginnerIssuesForRepo(orgLogin, repoName) {
  const cacheKey = `org-match:beginner-issues:${orgLogin.toLowerCase()}/${repoName.toLowerCase()}`;
  const result = await withCache(
    cacheKey,
    'org-issues',
    async () => {
      const raw = await githubRequest(
        `/repos/${orgLogin}/${repoName}/issues?state=open&labels=${encodeURIComponent('good first issue')}&per_page=5&sort=updated`,
        { allow404: true, allow409: true }
      );
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((item) => !item.pull_request)
        .slice(0, 4)
        .map(normalizeIssue);
    },
    ISSUES_TTL_SECONDS
  );

  return {
    issues: result.data,
    cached: result.cached,
  };
}

function scoreOrgByRules(entry, skillTokens) {
  const langLower = normalizeTag(entry.language);
  const topicsLower = entry.topics.map(normalizeTag).filter(Boolean);

  const matchingSkills = [];
  const seenMatches = new Set();

  // Check primary language match
  const languageMatched = langLower && skillTokens.some((token) => langLower === token || langLower.includes(token) || token.includes(langLower));
  if (languageMatched && !seenMatches.has(entry.language)) {
    matchingSkills.push(entry.language);
    seenMatches.add(entry.language.toLowerCase());
  }

  // Check topic matches
  for (const topic of entry.topics) {
    const tLower = normalizeTag(topic);
    const hit = skillTokens.some((token) => tLower === token || tLower.includes(token) || token.includes(tLower));
    if (hit && !seenMatches.has(tLower)) {
      matchingSkills.push(topic);
      seenMatches.add(tLower);
    }
  }

  // Identify up to 4 skills (primary language + topics) used by the repo that the student did not list
  const repoSkillPool = [
    ...(entry.language ? [entry.language] : []),
    ...entry.topics.filter((t) => !['hacktoberfest', 'good-first-issue', 'good-first-issues', 'beginner'].includes(normalizeTag(t))),
  ];
  const missingSkills = [];
  const seenMissing = new Set();
  for (const skill of repoSkillPool) {
    const lower = normalizeTag(skill);
    if (!seenMatches.has(lower) && !seenMissing.has(lower)) {
      missingSkills.push(skill);
      seenMissing.add(lower);
    }
    if (missingSkills.length >= 4) break;
  }

  let score = 0;
  if (languageMatched) score += 4;
  score += Math.max(0, matchingSkills.length - (languageMatched ? 1 : 0)) * 3;
  if (entry.openIssuesCount > 0) score += 1;

  let reason = '';
  if (languageMatched && matchingSkills.length > 1) {
    reason = `Matched primary language (${entry.language}) and topic(s): ${matchingSkills.slice(1, 4).join(', ')}.`;
  } else if (languageMatched) {
    reason = `Primary repository language is ${entry.language}, matching your entered skills.`;
  } else if (matchingSkills.length > 0) {
    reason = `Matched repository topic(s): ${matchingSkills.slice(0, 4).join(', ')}.`;
  } else {
    reason = `No direct language or topic match found for your input; shown from the seeded list as a well-known open-source repo (${entry.language || 'multi-language'}).`;
  }

  return {
    score,
    matchedDirect: matchingSkills.length > 0,
    matchingSkills,
    missingSkills,
    reason,
  };
}

export async function findMatchingOrgs({ skills = '', interests = '' }) {
  const combinedInput = `${skills} ${interests}`.trim();
  const skillTokens = tokenizeInput(combinedInput);

  if (skillTokens.length === 0) {
    const err = new Error('Enter at least one skill or interest (for example: Python, JavaScript, documentation).');
    err.status = 400;
    throw err;
  }

  const catalogResult = await withCache(
    CATALOG_CACHE_KEY,
    'org-catalog',
    fetchSeededCatalog,
    CATALOG_TTL_SECONDS
  );

  const scored = catalogResult.data
    .map((entry) => ({
      entry,
      ...scoreOrgByRules(entry, skillTokens),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.entry.openIssuesCount - a.entry.openIssuesCount;
    });

  // Show 3 to 5 organisations (prefer direct matches, cap at 5, minimum 3 when available).
  const directMatches = scored.filter((item) => item.matchedDirect);
  const selected =
    directMatches.length >= 3
      ? directMatches.slice(0, 5)
      : scored.slice(0, Math.min(3, scored.length));

  // Fetch beginner issues ONLY for the 3-5 selected repos to stay frugal with GitHub rate limits.
  const enriched = await Promise.all(
    selected.map(async (item) => {
      let beginnerIssues = [];
      let issuesFetchNote = null;
      try {
        const res = await fetchBeginnerIssuesForRepo(item.entry.orgLogin, item.entry.repoName);
        beginnerIssues = res.issues;
        if (beginnerIssues.length === 0) {
          issuesFetchNote = 'No open issues currently labelled "good first issue".';
        }
      } catch (err) {
        issuesFetchNote = err.status === 429
          ? 'GitHub rate limit reached before fetching beginner issues.'
          : 'Could not load beginner issues right now.';
      }

      return {
        orgLogin: item.entry.orgLogin,
        orgUrl: item.entry.orgUrl,
        repo: {
          fullName: item.entry.repoFullName,
          name: item.entry.repoName,
          url: item.entry.repoUrl,
          description: item.entry.description,
          language: item.entry.language || 'Not specified',
          topics: item.entry.topics,
          openIssuesCount: item.entry.openIssuesCount,
        },
        matchingSkills: item.matchingSkills,
        missingSkills: item.missingSkills,
        beginnerIssues,
        issuesFetchNote,
        reason: item.reason,
        matchedDirect: item.matchedDirect,
      };
    })
  );

  return {
    skills: skills.trim(),
    interests: interests.trim(),
    seededCount: SEEDED_ORGS.length,
    loadedFromGitHubCount: catalogResult.data.length,
    cached: catalogResult.cached,
    cacheSource: catalogResult.cacheSource,
    matches: enriched,
  };
}
