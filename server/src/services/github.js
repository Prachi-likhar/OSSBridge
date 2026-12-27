import { sanitizeText } from './validators.js';

const GITHUB_API = 'https://api.github.com';

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'OpenSource-Bridge/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (process.env.GITHUB_TOKEN?.trim()) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN.trim()}`;
  }
  return headers;
}

export async function githubRequest(path, { allow404 = false, allow409 = false } = {}) {
  if (typeof path !== 'string' || !path.startsWith('/')) {
    const badPathErr = new Error('Invalid GitHub API path.');
    badPathErr.status = 400;
    throw badPathErr;
  }
  let res;
  try {
    res = await fetch(`${GITHUB_API}${path}`, {
      headers: buildHeaders(),
      signal: AbortSignal.timeout(12000),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      const timeoutErr = new Error('GitHub API request timed out. Please retry or use the demo repository.');
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    const netErr = new Error('Could not reach the GitHub API right now. Check your network connection or use the demo repository.');
    netErr.status = 502;
    throw netErr;
  }

  if ((allow404 && res.status === 404) || (allow409 && res.status === 409)) {
    return null;
  }

  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (remaining === '0' || res.status === 429) {
      const reset = res.headers.get('x-ratelimit-reset');
      const resetHint = reset ? ` Resets at ${new Date(Number(reset) * 1000).toLocaleTimeString()}.` : '';
      const err = new Error(`GitHub API rate limit reached.${resetHint} Add GITHUB_TOKEN on the server or try the demo repository.`);
      err.status = 429;
      throw err;
    }
  }

  if (!res.ok) {
    const err = new Error(
      res.status === 404
        ? 'Repository, issue, or pull request not found (or it is private).'
        : res.status === 409
          ? 'This GitHub repository appears to be empty (no commits yet).'
          : `GitHub API returned status ${res.status}.`
    );
    err.status = res.status;
    throw err;
  }

  return res.json();
}

export async function fetchReadmeExcerpt(owner, repo) {
  const readme = await githubRequest(`/repos/${owner}/${repo}/readme`, { allow404: true, allow409: true });
  if (!readme || !readme.content) {
    return '';
  }
  try {
    const decoded = Buffer.from(readme.content, 'base64').toString('utf8');
    return sanitizeText(decoded, 3500);
  } catch {
    return '';
  }
}

export async function fetchContributingExcerpt(owner, repo) {
  const candidates = ['CONTRIBUTING.md', '.github/CONTRIBUTING.md', 'docs/CONTRIBUTING.md'];
  for (const path of candidates) {
    const file = await githubRequest(`/repos/${owner}/${repo}/contents/${path}`, {
      allow404: true,
      allow409: true,
    });
    if (file && file.content) {
      try {
        const decoded = Buffer.from(file.content, 'base64').toString('utf8');
        return sanitizeText(decoded, 2800);
      } catch {
        return '';
      }
    }
  }
  return '';
}

export async function fetchFileTree(owner, repo, branch = 'HEAD') {
  const tree = await githubRequest(`/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, {
    allow404: true,
    allow409: true,
  });
  if (!tree || !Array.isArray(tree.tree)) {
    return [];
  }
  return tree.tree
    .filter((item) => item.type === 'blob' && typeof item.path === 'string')
    .map((item) => item.path)
    .filter((p) => !p.includes('node_modules/') && !p.startsWith('.git/'))
    .slice(0, 600);
}

export function normalizeIssue(issue) {
  return {
    number: issue.number,
    title: sanitizeText(issue.title, 260),
    body: sanitizeText(issue.body || '', 5000),
    state: issue.state,
    htmlUrl: issue.html_url,
    labels: Array.isArray(issue.labels)
      ? issue.labels.map((l) => (typeof l === 'string' ? l : l.name)).filter(Boolean)
      : [],
    commentsCount: issue.comments || 0,
    createdAt: issue.created_at,
    updatedAt: issue.updated_at,
    author: issue.user?.login || 'unknown',
  };
}

export async function fetchRepoBundle(owner, repo) {
  const [repoJson, rawIssues, readmeExcerpt, contributingExcerpt] = await Promise.all([
    githubRequest(`/repos/${owner}/${repo}`),
    githubRequest(`/repos/${owner}/${repo}/issues?state=open&per_page=35&sort=updated`),
    fetchReadmeExcerpt(owner, repo),
    fetchContributingExcerpt(owner, repo),
  ]);

  const defaultBranch = repoJson.default_branch || 'main';
  const fileTree = await fetchFileTree(owner, repo, defaultBranch);

  // GitHub's /issues endpoint includes pull requests; exclude them.
  const issues = (Array.isArray(rawIssues) ? rawIssues : [])
    .filter((item) => !item.pull_request)
    .map(normalizeIssue);

  return {
    isDemo: false,
    repo: {
      owner: repoJson.owner?.login || owner,
      name: repoJson.name || repo,
      fullName: repoJson.full_name || `${owner}/${repo}`,
      description: sanitizeText(repoJson.description || '', 400),
      htmlUrl: repoJson.html_url || `https://github.com/${owner}/${repo}`,
      defaultBranch,
      language: repoJson.language || 'Not specified',
      stargazersCount: repoJson.stargazers_count || 0,
      openIssuesCount: repoJson.open_issues_count || issues.length,
      topics: Array.isArray(repoJson.topics) ? repoJson.topics.slice(0, 8) : [],
    },
    issues,
    readmeExcerpt,
    contributingExcerpt,
    fileTree,
  };
}

export async function fetchIssueBundle(owner, repo, issueNumber) {
  const [repoJson, issueJson, rawComments, readmeExcerpt, contributingExcerpt] = await Promise.all([
    githubRequest(`/repos/${owner}/${repo}`),
    githubRequest(`/repos/${owner}/${repo}/issues/${issueNumber}`),
    githubRequest(`/repos/${owner}/${repo}/issues/${issueNumber}/comments?per_page=15`, { allow404: true }),
    fetchReadmeExcerpt(owner, repo),
    fetchContributingExcerpt(owner, repo),
  ]);

  if (issueJson.pull_request) {
    const err = new Error(`#${issueNumber} is a pull request, not an issue. Paste it in the PR Readiness Check instead.`);
    err.status = 400;
    throw err;
  }

  const defaultBranch = repoJson.default_branch || 'main';
  const fileTree = await fetchFileTree(owner, repo, defaultBranch);

  return {
    isDemo: false,
    repo: {
      owner: repoJson.owner?.login || owner,
      name: repoJson.name || repo,
      fullName: repoJson.full_name || `${owner}/${repo}`,
      htmlUrl: repoJson.html_url || `https://github.com/${owner}/${repo}`,
      defaultBranch,
      language: repoJson.language || 'Not specified',
    },
    issue: {
      ...normalizeIssue(issueJson),
      comments: (Array.isArray(rawComments) ? rawComments : []).map((c) => ({
        author: c.user?.login || 'unknown',
        createdAt: c.created_at,
        body: sanitizeText(c.body || '', 1200),
      })),
    },
    readmeExcerpt,
    contributingExcerpt,
    fileTree,
  };
}

export function extractLinkedIssueNumber(text) {
  if (!text || typeof text !== 'string') return null;
  const keywordMatch = text.match(/(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/i);
  if (keywordMatch) {
    return Number(keywordMatch[1]);
  }
  const refMatch = text.match(/(?:^|\s)#(\d+)\b/);
  if (refMatch) {
    return Number(refMatch[1]);
  }
  return null;
}

export async function fetchPrBundle(owner, repo, prNumber) {
  const [prJson, rawFiles, rawCommits, rawReviews, combinedStatus] = await Promise.all([
    githubRequest(`/repos/${owner}/${repo}/pulls/${prNumber}`),
    githubRequest(`/repos/${owner}/${repo}/pulls/${prNumber}/files?per_page=100`, { allow404: true }),
    githubRequest(`/repos/${owner}/${repo}/pulls/${prNumber}/commits?per_page=30`, { allow404: true }),
    githubRequest(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews?per_page=30`, { allow404: true }),
    githubRequest(`/repos/${owner}/${repo}/commits/${prNumber}/status`, { allow404: true }),
  ]);

  const headSha = prJson.head?.sha;
  let checks = [];
  let combinedState = combinedStatus?.state || 'pending';

  if (headSha) {
    const [checkRunsJson, shaStatusJson] = await Promise.all([
      githubRequest(`/repos/${owner}/${repo}/commits/${headSha}/check-runs?per_page=50`, { allow404: true }),
      githubRequest(`/repos/${owner}/${repo}/commits/${headSha}/status`, { allow404: true }),
    ]);

    if (checkRunsJson && Array.isArray(checkRunsJson.check_runs)) {
      checks = checkRunsJson.check_runs.map((run) => ({
        name: run.name,
        status: run.status,
        conclusion: run.conclusion || (run.status === 'completed' ? 'neutral' : 'pending'),
        url: run.html_url || '',
      }));
    }

    if (shaStatusJson && Array.isArray(shaStatusJson.statuses)) {
      for (const st of shaStatusJson.statuses) {
        checks.push({
          name: st.context || 'status check',
          status: st.state === 'pending' ? 'in_progress' : 'completed',
          conclusion: st.state === 'success' ? 'success' : st.state === 'pending' ? 'pending' : 'failure',
          url: st.target_url || '',
        });
      }
      if (shaStatusJson.state) {
        combinedState = shaStatusJson.state;
      }
    }
  }

  const linkedIssueNumber = extractLinkedIssueNumber(`${prJson.title || ''}\n${prJson.body || ''}`);
  let linkedIssue = null;
  if (linkedIssueNumber) {
    const issueJson = await githubRequest(`/repos/${owner}/${repo}/issues/${linkedIssueNumber}`, { allow404: true });
    if (issueJson && !issueJson.pull_request) {
      linkedIssue = normalizeIssue(issueJson);
    }
  }

  return {
    isDemo: false,
    repo: {
      owner,
      name: repo,
      fullName: `${owner}/${repo}`,
      htmlUrl: `https://github.com/${owner}/${repo}`,
    },
    pr: {
      number: prJson.number,
      title: sanitizeText(prJson.title || '', 260),
      body: sanitizeText(prJson.body || '', 6000),
      state: prJson.merged ? 'merged' : prJson.state,
      draft: Boolean(prJson.draft),
      htmlUrl: prJson.html_url,
      author: prJson.user?.login || 'unknown',
      baseBranch: prJson.base?.ref || 'main',
      headBranch: prJson.head?.ref || '',
      createdAt: prJson.created_at,
      updatedAt: prJson.updated_at,
      additions: prJson.additions || 0,
      deletions: prJson.deletions || 0,
      changedFilesCount: prJson.changed_files || 0,
      commitsCount: prJson.commits || 0,
      files: (Array.isArray(rawFiles) ? rawFiles : []).map((f) => ({
        filename: f.filename,
        status: f.status,
        additions: f.additions || 0,
        deletions: f.deletions || 0,
        changes: f.changes || 0,
      })),
      commits: (Array.isArray(rawCommits) ? rawCommits : []).map((c) => ({
        sha: (c.sha || '').slice(0, 7),
        message: sanitizeText((c.commit?.message || '').split('\n')[0], 180),
        author: c.author?.login || c.commit?.author?.name || 'unknown',
      })),
      reviews: (Array.isArray(rawReviews) ? rawReviews : [])
        .filter((r) => r.state && r.state !== 'PENDING')
        .map((r) => ({
          author: r.user?.login || 'unknown',
          state: r.state,
          body: sanitizeText(r.body || '', 600),
          submittedAt: r.submitted_at,
        })),
      checks,
      combinedState,
      linkedIssueNumber,
    },
    linkedIssue,
  };
}

export async function fetchCompareBundle(owner, repo, base, head, draftTitle = '', draftBody = '') {
  const encodedBase = encodeURIComponent(base);
  const encodedHead = encodeURIComponent(head);
  const compareJson = await githubRequest(
    `/repos/${owner}/${repo}/compare/${encodedBase}...${encodedHead}`
  );

  const rawFiles = Array.isArray(compareJson.files) ? compareJson.files : [];
  // GitHub Compare API caps returned files at 300.
  const filesTruncated = rawFiles.length >= 300;
  const commits = Array.isArray(compareJson.commits) ? compareJson.commits : [];
  const headCommit = commits.length > 0 ? commits[commits.length - 1] : null;
  const headSha = headCommit?.sha || null;

  let checks = [];
  let combinedState = 'not_checked';

  if (headSha) {
    const [checkRunsJson, shaStatusJson] = await Promise.all([
      githubRequest(`/repos/${owner}/${repo}/commits/${headSha}/check-runs?per_page=50`, { allow404: true, allow409: true }),
      githubRequest(`/repos/${owner}/${repo}/commits/${headSha}/status`, { allow404: true, allow409: true }),
    ]);

    if (checkRunsJson && Array.isArray(checkRunsJson.check_runs)) {
      checks = checkRunsJson.check_runs.map((run) => ({
        name: run.name,
        status: run.status,
        conclusion: run.conclusion || (run.status === 'completed' ? 'neutral' : 'pending'),
        url: run.html_url || '',
      }));
    }

    if (shaStatusJson && Array.isArray(shaStatusJson.statuses)) {
      for (const st of shaStatusJson.statuses) {
        checks.push({
          name: st.context || 'status check',
          status: st.state === 'pending' ? 'in_progress' : 'completed',
          conclusion: st.state === 'success' ? 'success' : st.state === 'pending' ? 'pending' : 'failure',
          url: st.target_url || '',
        });
      }
      if (shaStatusJson.statuses.length > 0 && shaStatusJson.state) {
        combinedState = shaStatusJson.state;
      }
    }
  }

  const safeTitle = sanitizeText(draftTitle, 260);
  const safeBody = sanitizeText(draftBody, 6000);
  const linkedIssueNumber = extractLinkedIssueNumber(`${safeTitle}\n${safeBody}`);
  let linkedIssue = null;
  if (linkedIssueNumber) {
    const issueJson = await githubRequest(`/repos/${owner}/${repo}/issues/${linkedIssueNumber}`, {
      allow404: true,
      allow409: true,
    });
    if (issueJson && !issueJson.pull_request) {
      linkedIssue = normalizeIssue(issueJson);
    }
  }

  const additions = rawFiles.reduce((sum, f) => sum + (f.additions || 0), 0);
  const deletions = rawFiles.reduce((sum, f) => sum + (f.deletions || 0), 0);

  return {
    isDemo: false,
    repo: {
      owner,
      name: repo,
      fullName: `${owner}/${repo}`,
      htmlUrl: `https://github.com/${owner}/${repo}`,
    },
    compare: {
      base,
      head,
      htmlUrl: compareJson.html_url || `https://github.com/${owner}/${repo}/compare/${base}...${head}`,
      status: compareJson.status || 'diverged',
      aheadBy: compareJson.ahead_by || commits.length,
      behindBy: compareJson.behind_by || 0,
      totalCommits: compareJson.total_commits || commits.length,
      filesTruncated,
      filesReturnedCount: rawFiles.length,
      headSha: headSha ? headSha.slice(0, 7) : null,
    },
    draftPr: {
      number: 0,
      title: safeTitle || '(Untitled draft PR)',
      body: safeBody,
      state: 'draft',
      draft: true,
      htmlUrl: compareJson.html_url || `https://github.com/${owner}/${repo}/compare/${base}...${head}`,
      author: headCommit?.author?.login || headCommit?.commit?.author?.name || 'contributor',
      baseBranch: base,
      headBranch: head,
      additions,
      deletions,
      changedFilesCount: rawFiles.length,
      commitsCount: compareJson.total_commits || commits.length,
      files: rawFiles.map((f) => ({
        filename: f.filename,
        status: f.status,
        additions: f.additions || 0,
        deletions: f.deletions || 0,
        changes: f.changes || 0,
      })),
      commits: commits.slice(0, 30).map((c) => ({
        sha: (c.sha || '').slice(0, 7),
        message: sanitizeText((c.commit?.message || '').split('\n')[0], 180),
        author: c.author?.login || c.commit?.author?.name || 'unknown',
      })),
      reviews: [],
      checks,
      combinedState,
      linkedIssueNumber,
    },
    linkedIssue,
  };
}
