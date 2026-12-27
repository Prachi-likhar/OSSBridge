const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: options.signal || AbortSignal.timeout(20000),
      ...options,
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new Error('Request timed out. The server took too long to respond — please retry.');
    }
    throw new Error('Network error. Check that the API server is running and try again.');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const isProxyDown = !data && [500, 502, 503, 504].includes(res.status);
    const message =
      data?.error ||
      (isProxyDown
        ? 'Cannot reach the API server on port 4000. Start the backend in another terminal with: cd server && npm start'
        : `Request failed with status ${res.status}.`);
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return data;
}

export function fetchHealth() {
  return request('/api/health');
}

export function fetchDemoBundle() {
  return request('/api/demo');
}

export function loadRepository(url) {
  return request('/api/repo', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

export function matchIssues(url, skills) {
  return request('/api/match', {
    method: 'POST',
    body: JSON.stringify({ url, skills }),
  });
}

export function matchOrganisations(skills, interests) {
  return request('/api/org-match', {
    method: 'POST',
    body: JSON.stringify({ skills, interests }),
  });
}

export function loadIssueGuide(url, issueNumber) {
  return request('/api/issue', {
    method: 'POST',
    body: JSON.stringify({ url, issueNumber }),
  });
}

export function checkPullRequest(url) {
  return request('/api/pr', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

export function checkBeforeOpeningPr({ url, title, body }) {
  return request('/api/pre-pr-check', {
    method: 'POST',
    body: JSON.stringify({ url, title, body }),
  });
}

export function askBridgeGuide(payload) {
  return request('/api/guide-chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function checkIssueAvailability(url, issueNumber) {
  return request('/api/issue-availability', {
    method: 'POST',
    body: JSON.stringify({ url, issueNumber }),
  });
}

export function fetchPathways() {
  return request('/api/pathways');
}

export function discoverRepositories(filters) {
  return request('/api/discover', {
    method: 'POST',
    body: JSON.stringify(filters),
  });
}

export function fetchRepoConfig(repoFullName) {
  return request(`/api/repo-config?repo=${encodeURIComponent(repoFullName)}`);
}

export function saveRepoConfig(repoFullName, rules) {
  return request('/api/repo-config', {
    method: 'PUT',
    body: JSON.stringify({ repo: repoFullName, rules }),
  });
}
