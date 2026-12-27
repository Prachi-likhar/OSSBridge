const SEGMENT_RE = /^[A-Za-z0-9._-]+$/;

export function parseGitHubRepoUrl(rawInput) {
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    throw new Error('Enter a public GitHub repository URL.');
  }

  const input = rawInput.trim();

  // Support shorthand owner/repo as a small convenience
  if (/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(input)) {
    const [owner, repoRaw] = input.split('/');
    const repo = repoRaw.replace(/\.git$/i, '');
    return {
      owner,
      repo,
      url: `https://github.com/${owner}/${repo}`,
    };
  }

  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    throw new Error('Invalid URL. Use https://github.com/owner/repo.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http(s) GitHub URLs are supported.');
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    throw new Error('Only github.com repository URLs are allowed.');
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length < 2) {
    throw new Error('Repository URL must include owner and repo name.');
  }

  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/i, '');

  if (!SEGMENT_RE.test(owner) || !SEGMENT_RE.test(repo)) {
    throw new Error('Repository owner or name contains invalid characters.');
  }

  return {
    owner,
    repo,
    url: `https://github.com/${owner}/${repo}`,
  };
}

export function parseGitHubPrUrl(rawInput) {
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    throw new Error('Enter a public GitHub pull request URL.');
  }

  let parsed;
  try {
    parsed = new URL(rawInput.trim());
  } catch {
    throw new Error('Invalid URL. Use https://github.com/owner/repo/pull/123.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http(s) GitHub URLs are supported.');
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    throw new Error('Only github.com pull request URLs are allowed.');
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length < 4 || parts[2] !== 'pull') {
    throw new Error('PR URL must match https://github.com/owner/repo/pull/123.');
  }

  const owner = parts[0];
  const repo = parts[1];
  const number = Number(parts[3]);

  if (!SEGMENT_RE.test(owner) || !SEGMENT_RE.test(repo)) {
    throw new Error('Repository owner or name contains invalid characters.');
  }

  if (!Number.isInteger(number) || number <= 0) {
    throw new Error('Pull request number must be a positive integer.');
  }

  return {
    owner,
    repo,
    number,
    url: `https://github.com/${owner}/${repo}/pull/${number}`,
  };
}

export function parseGitHubCompareUrl(rawInput) {
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    throw new Error('Enter a public GitHub compare URL.');
  }

  let parsed;
  try {
    parsed = new URL(rawInput.trim());
  } catch {
    throw new Error('Invalid URL. Use https://github.com/owner/repo/compare/main...branch.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http(s) GitHub URLs are supported.');
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    throw new Error('Only github.com compare URLs are allowed.');
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length < 4 || parts[2] !== 'compare') {
    throw new Error('Compare URL must match https://github.com/owner/repo/compare/base...head.');
  }

  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/i, '');

  if (!SEGMENT_RE.test(owner) || !SEGMENT_RE.test(repo)) {
    throw new Error('Repository owner or name contains invalid characters.');
  }

  // Rejoin remaining path segments to support branch names containing slashes (e.g. fix/empty-query)
  const spec = decodeURIComponent(parts.slice(3).join('/'));
  const sep = spec.includes('...') ? '...' : spec.includes('..') ? '..' : null;
  if (!sep) {
    throw new Error('Compare URL must include base...head (for example: main...my-branch or main...user:my-branch).');
  }

  const sepIdx = spec.indexOf(sep);
  const base = spec.slice(0, sepIdx).trim();
  const head = spec.slice(sepIdx + sep.length).trim();

  const REF_RE = /^[A-Za-z0-9._:/-]+$/;
  if (!base || !head || base.includes('..') || head.includes('..') || !REF_RE.test(base) || !REF_RE.test(head)) {
    throw new Error('Compare base or head branch contains invalid characters.');
  }

  return {
    owner,
    repo,
    base,
    head,
    isFork: head.includes(':'),
    url: `https://github.com/${owner}/${repo}/compare/${base}...${head}`,
  };
}

export function parseIssueNumber(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error('Issue number must be a positive integer.');
  }
  return n;
}

export function sanitizeText(value, maxLength = 4000) {
  if (typeof value !== 'string') return '';
  // Strip null bytes and cap length before sending to LLM or returning.
  return value.replace(/\u0000/g, '').trim().slice(0, maxLength);
}
