import { getPathwayById } from '../data/pathways.js';
import { withCache } from './cache.js';
import { githubRequest } from './github.js';
import { sanitizeText } from './validators.js';

const DISCOVERY_TTL_SECONDS = 1800; // 30 minutes

function buildSearchQuery({ query, topic, language, difficulty, pathway, activeOnly }) {
  const terms = [];
  const cleanQuery = sanitizeText(query || '', 120);
  const cleanTopic = sanitizeText(topic || '', 60).toLowerCase().replace(/[^a-z0-9-]/g, '');
  const cleanLanguage = sanitizeText(language || '', 40).replace(/[^a-zA-Z0-9+#.-]/g, '');

  if (cleanQuery) terms.push(cleanQuery);
  if (cleanTopic) terms.push(`topic:${cleanTopic}`);
  if (cleanLanguage) terms.push(`language:${cleanLanguage}`);

  const selectedPathway = getPathwayById(pathway);
  if (selectedPathway.searchTopic && !cleanTopic) {
    terms.push(`topic:${selectedPathway.searchTopic}`);
  }

  if (difficulty === 'beginner') {
    terms.push('good-first-issues:>0');
  } else if (difficulty === 'intermediate') {
    terms.push('help-wanted-issues:>0');
  }

  if (activeOnly !== false) {
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    terms.push(`pushed:>=${ninetyDaysAgo}`);
  }

  // Always require open issues and public non-archived repos
  terms.push('archived:false');
  terms.push('is:public');

  return terms.join(' ');
}

export async function discoverRepositories(filters = {}) {
  const q = buildSearchQuery(filters);
  const cacheKey = `discover:${q.toLowerCase()}`;

  const result = await withCache(
    cacheKey,
    'discover',
    async () => {
      const data = await githubRequest(
        `/search/repositories?q=${encodeURIComponent(q)}&sort=updated&order=desc&per_page=10`
      );
      const items = Array.isArray(data?.items) ? data.items : [];
      return {
        totalCount: data?.total_count || 0,
        query: q,
        repositories: items.map((repo) => ({
          fullName: repo.full_name,
          owner: repo.owner?.login || '',
          name: repo.name,
          description: sanitizeText(repo.description || '', 260),
          htmlUrl: repo.html_url,
          language: repo.language || 'Not specified',
          topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 6) : [],
          stargazersCount: repo.stargazers_count || 0,
          openIssuesCount: repo.open_issues_count || 0,
          pushedAt: repo.pushed_at,
        })),
      };
    },
    DISCOVERY_TTL_SECONDS
  );

  return {
    ...result.data,
    pathway: getPathwayById(filters.pathway).id,
    cached: result.cached,
    cacheSource: result.cacheSource,
  };
}
