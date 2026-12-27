import crypto from 'node:crypto';
import express from 'express';
import { demoRepoData, DEMO_OWNER, DEMO_REPO, getDemoIssue, getDemoPr } from '../data/demoRepo.js';
import { CONTRIBUTION_PATHWAYS } from '../data/pathways.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { getRepoConfig, saveRepoConfig } from '../models/RepoConfig.js';
import { checkLiveIssueAvailability, getDemoIssueAvailability } from '../services/availability.js';
import { withCache } from '../services/cache.js';
import { getDbStatus } from '../services/db.js';
import { discoverRepositories } from '../services/discovery.js';
import {
  extractLinkedIssueNumber,
  fetchCompareBundle,
  fetchIssueBundle,
  fetchPrBundle,
  fetchRepoBundle,
} from '../services/github.js';
import {
  answerBridgeGuide,
  generateIssueGuide,
  recommendIssues,
  summarizePrForReview,
} from '../services/openrouter.js';
import { findMatchingOrgs } from '../services/orgMatch.js';
import { evaluatePrReadiness } from '../services/rules.js';
import {
  parseGitHubCompareUrl,
  parseGitHubPrUrl,
  parseGitHubRepoUrl,
  parseIssueNumber,
  sanitizeText,
} from '../services/validators.js';

export const apiRouter = express.Router();

const apiRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 45,
  message: 'Too many requests (45 per minute). Please pause briefly and try again.',
});

const aiRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  message: 'AI request limit reached (20 requests per minute). Please pause briefly and try again.',
});

function isDemoUrl(url = '') {
  const normalized = String(url).trim().toLowerCase();
  return (
    normalized === 'demo' ||
    normalized.includes('github.com/demo/field-notes-cli') ||
    normalized === `${DEMO_OWNER}/${DEMO_REPO}`
  );
}

apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'opensource-bridge-api',
    db: getDbStatus(),
    githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN?.trim()),
    llmConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    llmModel: process.env.OPENROUTER_MODEL?.trim() || 'openai/gpt-4o-mini',
  });
});

apiRouter.get('/demo', (_req, res) => {
  res.json({
    ...demoRepoData,
    samplePrUrl: 'https://github.com/demo/field-notes-cli/pull/63',
    cached: false,
    cacheSource: 'demo',
  });
});

// Extensible contribution pathways (GSoC is one optional pathway, not a limitation)
apiRouter.get('/pathways', (_req, res) => {
  res.json({ pathways: CONTRIBUTION_PATHWAYS });
});

// Universal GitHub repository discovery
apiRouter.post('/discover', apiRateLimit, async (req, res) => {
  try {
    const result = await discoverRepositories({
      query: req.body?.query || '',
      topic: req.body?.topic || '',
      language: req.body?.language || '',
      difficulty: req.body?.difficulty || 'beginner',
      pathway: req.body?.pathway || 'general',
      activeOnly: req.body?.activeOnly !== false,
    });
    return res.json(result);
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Could not search GitHub repositories.' });
  }
});

// Per-repository configurable rules (for maintainers managing multiple repos)
apiRouter.get('/repo-config', async (req, res) => {
  try {
    const repo = sanitizeText(String(req.query?.repo || ''), 160);
    if (!repo) {
      return res.status(400).json({ error: 'Provide ?repo=owner/name.' });
    }
    const config = await getRepoConfig(repo);
    return res.json(config);
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Could not load repository configuration.' });
  }
});

apiRouter.put('/repo-config', apiRateLimit, async (req, res) => {
  try {
    const repo = sanitizeText(String(req.body?.repo || ''), 160);
    if (!repo) {
      return res.status(400).json({ error: 'Repository name (owner/name) is required.' });
    }
    const saved = await saveRepoConfig(repo, req.body?.rules || req.body);
    return res.json(saved);
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Could not save repository configuration.' });
  }
});

// Step 1: Load public GitHub repository and list open issues
apiRouter.post('/repo', apiRateLimit, async (req, res) => {
  try {
    const rawUrl = req.body?.url || '';
    if (isDemoUrl(rawUrl)) {
      return res.json({
        isDemo: true,
        demoLabel: demoRepoData.demoLabel,
        repo: demoRepoData.repo,
        issues: demoRepoData.issues,
        readmeExcerpt: demoRepoData.readmeExcerpt,
        fileTreeCount: demoRepoData.fileTree.length,
        cached: false,
        cacheSource: 'demo',
      });
    }

    const { owner, repo } = parseGitHubRepoUrl(rawUrl);
    const cacheKey = `repo:${owner.toLowerCase()}/${repo.toLowerCase()}`;

    const result = await withCache(cacheKey, 'repo', () => fetchRepoBundle(owner, repo));
    return res.json({
      isDemo: false,
      repo: result.data.repo,
      issues: result.data.issues,
      readmeExcerpt: result.data.readmeExcerpt,
      fileTreeCount: result.data.fileTree.length,
      cached: result.cached,
      cacheSource: result.cacheSource,
    });
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Could not load repository.' });
  }
});

// Step 2: Recommend 3 suitable issues based on student skills
apiRouter.post('/match', aiRateLimit, async (req, res) => {
  try {
    const rawUrl = req.body?.url || '';
    const skills = sanitizeText(req.body?.skills || '', 300);

    if (!skills || skills.length < 2) {
      return res.status(400).json({ error: 'Enter at least one skill or interest (for example: JavaScript, docs, testing).' });
    }

    if (isDemoUrl(rawUrl)) {
      const result = await recommendIssues(demoRepoData.repo, demoRepoData.issues, skills);
      return res.json({
        isDemo: true,
        skills,
        ...result,
        cached: false,
      });
    }

    const { owner, repo } = parseGitHubRepoUrl(rawUrl);
    const repoKey = `repo:${owner.toLowerCase()}/${repo.toLowerCase()}`;
    const repoCached = await withCache(repoKey, 'repo', () => fetchRepoBundle(owner, repo));

    if (!repoCached.data.issues || repoCached.data.issues.length === 0) {
      return res.json({
        isDemo: false,
        skills,
        recommendations: [],
        aiMode: 'none',
        note: 'This repository has no open issues to match right now.',
        cached: repoCached.cached,
      });
    }

    const matchKey = `match:${owner.toLowerCase()}/${repo.toLowerCase()}:${skills.toLowerCase()}`;
    const matched = await withCache(
      matchKey,
      'match',
      () => recommendIssues(repoCached.data.repo, repoCached.data.issues, skills),
      600
    );

    return res.json({
      isDemo: false,
      skills,
      ...matched.data,
      cached: matched.cached,
      cacheSource: matched.cacheSource,
    });
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Could not match issues.' });
  }
});

// After Step 2: Org Match (3 to 5 suitable GitHub organisations from seeded list)
apiRouter.post('/org-match', apiRateLimit, async (req, res) => {
  try {
    const skills = sanitizeText(req.body?.skills || '', 300);
    const interests = sanitizeText(req.body?.interests || '', 300);

    const result = await findMatchingOrgs({ skills, interests });
    return res.json(result);
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Could not match organisations.' });
  }
});

// Step 3: Issue guide (simple explanation, likely files, checklist, testing advice)
apiRouter.post('/issue', aiRateLimit, async (req, res) => {
  try {
    const rawUrl = req.body?.url || '';
    const issueNumber = parseIssueNumber(req.body?.issueNumber);

    if (isDemoUrl(rawUrl)) {
      const issue = getDemoIssue(issueNumber);
      if (!issue) {
        return res.status(404).json({ error: `Demo issue #${issueNumber} not found.` });
      }
      const guide = await generateIssueGuide({
        repo: demoRepoData.repo,
        issue,
        readmeExcerpt: demoRepoData.readmeExcerpt,
        fileTree: demoRepoData.fileTree,
      });
      return res.json({
        isDemo: true,
        demoLabel: demoRepoData.demoLabel,
        repo: demoRepoData.repo,
        issue,
        guide,
        cached: false,
      });
    }

    const { owner, repo } = parseGitHubRepoUrl(rawUrl);
    const cacheKey = `issue:${owner.toLowerCase()}/${repo.toLowerCase()}#${issueNumber}`;

    const result = await withCache(
      cacheKey,
      'issue',
      async () => {
        const bundle = await fetchIssueBundle(owner, repo, issueNumber);
        const guide = await generateIssueGuide(bundle);
        return {
          repo: bundle.repo,
          issue: bundle.issue,
          guide,
        };
      },
      900
    );

    return res.json({
      isDemo: false,
      ...result.data,
      cached: result.cached,
      cacheSource: result.cacheSource,
    });
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Could not load issue guide.' });
  }
});

// Check "Is this issue still free?" (assignees, linked open PRs, claiming comments)
apiRouter.post('/issue-availability', apiRateLimit, async (req, res) => {
  try {
    const rawUrl = req.body?.url || '';
    const issueNumber = parseIssueNumber(req.body?.issueNumber);

    if (isDemoUrl(rawUrl)) {
      const demo = getDemoIssueAvailability(issueNumber);
      if (!demo) {
        return res.status(404).json({ error: `Demo issue #${issueNumber} not found.` });
      }
      return res.json(demo);
    }

    const { owner, repo } = parseGitHubRepoUrl(rawUrl);
    const cacheKey = `issue-availability:${owner.toLowerCase()}/${repo.toLowerCase()}#${issueNumber}`;
    const result = await withCache(
      cacheKey,
      'availability',
      () => checkLiveIssueAvailability(owner, repo, issueNumber),
      600
    );

    return res.json({
      ...result.data,
      cached: result.cached,
      cacheSource: result.cacheSource,
    });
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Could not check issue availability.' });
  }
});

// Bridge Guide: grounded chat & voice assistant on repo and issue pages
apiRouter.post('/guide-chat', aiRateLimit, async (req, res) => {
  try {
    const rawUrl = req.body?.url || '';
    const question = sanitizeText(req.body?.question || '', 600);
    const preferredLanguage = req.body?.language === 'hi' ? 'hi' : 'en';
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const issueNumberRaw = req.body?.issueNumber;

    if (!question || question.length < 2) {
      return res.status(400).json({ error: 'Type or speak a question first.' });
    }

    if (isDemoUrl(rawUrl)) {
      const issue = issueNumberRaw ? getDemoIssue(Number(issueNumberRaw)) : null;
      const reply = await answerBridgeGuide({
        repo: demoRepoData.repo,
        issue,
        readmeExcerpt: demoRepoData.readmeExcerpt,
        contributingExcerpt: demoRepoData.contributingExcerpt || '',
        fileTree: demoRepoData.fileTree,
        question,
        history,
        preferredLanguage,
      });
      return res.json({
        isDemo: true,
        repoFullName: demoRepoData.repo.fullName,
        issueNumber: issue ? issue.number : null,
        ...reply,
      });
    }

    const { owner, repo } = parseGitHubRepoUrl(rawUrl);
    if (issueNumberRaw) {
      const issueNumber = parseIssueNumber(issueNumberRaw);
      const cacheKey = `issue-bundle:${owner.toLowerCase()}/${repo.toLowerCase()}#${issueNumber}`;
      const bundled = await withCache(
        cacheKey,
        'issue-bundle',
        () => fetchIssueBundle(owner, repo, issueNumber),
        900
      );
      const reply = await answerBridgeGuide({
        repo: bundled.data.repo,
        issue: bundled.data.issue,
        readmeExcerpt: bundled.data.readmeExcerpt || '',
        contributingExcerpt: bundled.data.contributingExcerpt || '',
        fileTree: bundled.data.fileTree || [],
        question,
        history,
        preferredLanguage,
      });
      return res.json({
        isDemo: false,
        repoFullName: bundled.data.repo.fullName,
        issueNumber,
        ...reply,
      });
    }

    const repoKey = `repo:${owner.toLowerCase()}/${repo.toLowerCase()}`;
    const repoCached = await withCache(repoKey, 'repo', () => fetchRepoBundle(owner, repo));
    const reply = await answerBridgeGuide({
      repo: repoCached.data.repo,
      issue: null,
      readmeExcerpt: repoCached.data.readmeExcerpt || '',
      contributingExcerpt: repoCached.data.contributingExcerpt || '',
      fileTree: repoCached.data.fileTree || [],
      question,
      history,
      preferredLanguage,
    });
    return res.json({
      isDemo: false,
      repoFullName: repoCached.data.repo.fullName,
      issueNumber: null,
      ...reply,
    });
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Bridge Guide could not answer right now.' });
  }
});

// Feature 1: Check before opening a PR (compare link + draft title/description)
apiRouter.post('/pre-pr-check', apiRateLimit, async (req, res) => {
  try {
    const rawUrl = req.body?.url || '';
    const draftTitle = sanitizeText(req.body?.title || '', 260);
    const draftBody = sanitizeText(req.body?.body || '', 6000);

    if (isDemoUrl(rawUrl)) {
      const demoPr = getDemoPr(63);
      const linkedIssueNumber = extractLinkedIssueNumber(`${draftTitle}\n${draftBody}`);
      const linkedIssue = linkedIssueNumber ? getDemoIssue(linkedIssueNumber) : null;
      const customRules = await getRepoConfig(demoRepoData.repo.fullName);
      const draftPr = {
        ...demoPr,
        number: 0,
        title: draftTitle || demoPr.title,
        body: draftBody,
        checks: [], // Demonstrate "Not checked" honestly when no CI results exist
        linkedIssueNumber,
      };
      const readiness = evaluatePrReadiness(draftPr, linkedIssue, customRules);
      return res.json({
        isDemo: true,
        demoLabel: 'Demo data — offline compare example with no CI runs yet.',
        repo: demoRepoData.repo,
        compare: {
          base: 'main',
          head: 'ananya-student:fix/empty-search-query',
          htmlUrl: 'https://github.com/demo/field-notes-cli/compare/main...ananya-student:fix/empty-search-query',
          aheadBy: 2,
          behindBy: 0,
          totalCommits: 2,
          filesTruncated: false,
          filesReturnedCount: demoPr.files.length,
          headSha: 'e4f5g6h',
        },
        readiness,
        cached: false,
      });
    }

    const { owner, repo, base, head } = parseGitHubCompareUrl(rawUrl);
    const repoFullName = `${owner}/${repo}`;
    const customRules = await getRepoConfig(repoFullName);
    const draftHash = crypto
      .createHash('sha1')
      .update(`${draftTitle}\n---\n${draftBody}\n---\n${JSON.stringify(customRules)}`)
      .digest('hex')
      .slice(0, 12);
    const cacheKey = `pre-pr:${owner.toLowerCase()}/${repo.toLowerCase()}:${base}...${head}:${draftHash}`;

    const result = await withCache(
      cacheKey,
      'pre-pr',
      async () => {
        const bundle = await fetchCompareBundle(owner, repo, base, head, draftTitle, draftBody);
        const readiness = evaluatePrReadiness(bundle.draftPr, bundle.linkedIssue, customRules);
        return {
          repo: bundle.repo,
          compare: bundle.compare,
          readiness,
        };
      },
      300
    );

    return res.json({
      isDemo: false,
      ...result.data,
      cached: result.cached,
      cacheSource: result.cacheSource,
    });
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Could not check compare link.' });
  }
});

// Steps 4, 5, 6: PR readiness check, maintainer view, and contribution trail
apiRouter.post('/pr', aiRateLimit, async (req, res) => {
  try {
    const rawUrl = req.body?.url || '';

    if (isDemoUrl(rawUrl)) {
      const pr = getDemoPr(63);
      const linkedIssue = pr.linkedIssueNumber ? getDemoIssue(pr.linkedIssueNumber) : null;
      const readiness = evaluatePrReadiness(pr, linkedIssue);
      const aiSummary = await summarizePrForReview({
        repo: demoRepoData.repo,
        pr,
        linkedIssue,
        readiness,
      });
      return res.json({
        isDemo: true,
        demoLabel: demoRepoData.demoLabel,
        repo: demoRepoData.repo,
        pr,
        linkedIssue,
        readiness,
        aiSummary,
        cached: false,
      });
    }

    const { owner, repo, number } = parseGitHubPrUrl(rawUrl);
    const repoFullName = `${owner}/${repo}`;
    const customRules = await getRepoConfig(repoFullName);
    const cacheKey = `pr:${owner.toLowerCase()}/${repo.toLowerCase()}#${number}:${customRules.minDescriptionLength}:${customRules.requireLinkedIssue}:${customRules.requireTests}:${customRules.requireDocsCheck}`;

    const result = await withCache(
      cacheKey,
      'pr',
      async () => {
        const bundle = await fetchPrBundle(owner, repo, number);
        const readiness = evaluatePrReadiness(bundle.pr, bundle.linkedIssue, customRules);
        const aiSummary = await summarizePrForReview({
          repo: bundle.repo,
          pr: bundle.pr,
          linkedIssue: bundle.linkedIssue,
          readiness,
        });
        return {
          repo: bundle.repo,
          pr: bundle.pr,
          linkedIssue: bundle.linkedIssue,
          readiness,
          aiSummary,
        };
      },
      600
    );

    return res.json({
      isDemo: false,
      ...result.data,
      cached: result.cached,
      cacheSource: result.cacheSource,
    });
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message || 'Could not inspect pull request.' });
  }
});
