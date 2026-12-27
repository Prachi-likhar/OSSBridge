import React, { useRef, useState } from 'react';
import { checkBeforeOpeningPr } from '../api/client.js';

const DEMO_COMPARE_URL = 'https://github.com/demo/field-notes-cli/compare/main...ananya-student:fix/empty-search-query';

const PRE_PR_STATUS_META = {
  pass: { text: 'Passed', className: 'status-pass' },
  not_checked: { text: 'Not checked', className: 'status-warn' },
  warn: { text: 'Needs fixing', className: 'status-warn' },
  missing: { text: 'Needs fixing', className: 'status-missing' },
};

export function PrePrCheckView() {
  const [url, setUrl] = useState(DEMO_COMPARE_URL);
  const [title, setTitle] = useState('Reject empty search queries with clear message');
  const [body, setBody] = useState(
    'Fixes #42 by checking for empty or whitespace-only queries before scanning notes. Added unit tests in tests/search.test.js and ran npm test locally.'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const reqIdRef = useRef(0);

  async function runCheck(payload) {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError('');
    try {
      const data = await checkBeforeOpeningPr(payload);
      if (reqId !== reqIdRef.current) return;
      setResult(data);
    } catch (err) {
      if (reqId !== reqIdRef.current) return;
      setError(err.message || 'Could not check compare link.');
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    runCheck({ url, title, body });
  }

  function handleLoadDemo() {
    const demoUrl = DEMO_COMPARE_URL;
    const demoTitle = 'Reject empty search queries with clear message';
    const demoBody =
      'Fixes #42 by checking for empty or whitespace-only queries before scanning notes. Added unit tests in tests/search.test.js and ran npm test locally.';
    setUrl(demoUrl);
    setTitle(demoTitle);
    setBody(demoBody);
    runCheck({ url: demoUrl, title: demoTitle, body: demoBody });
  }

  return (
    <div className="pr-view">
      <section className="pr-input-band" aria-labelledby="pre-pr-heading">
        <h2 id="pre-pr-heading" className="page-section-title">Check before opening a PR</h2>
        <p className="section-sub">
          Paste a GitHub compare link (including branches from a fork like <code className="code-inline">main...user:branch</code>) along with your draft PR title and description. Nothing is posted to GitHub.
        </p>

        <form onSubmit={handleSubmit} className="org-match-form" noValidate>
          <div className="org-field">
            <label htmlFor="compare-url-input" className="field-label">GitHub compare link</label>
            <input
              id="compare-url-input"
              type="text"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://github.com/owner/repo/compare/main...your-user:your-branch"
              className="field-input field-input-full"
            />
          </div>

          <div className="org-field">
            <label htmlFor="draft-pr-title" className="field-label">Draft PR title</label>
            <input
              id="draft-pr-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary of your change"
              className="field-input field-input-full"
            />
          </div>

          <div className="org-field">
            <label htmlFor="draft-pr-body" className="field-label">Draft PR description</label>
            <textarea
              id="draft-pr-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Explain what changed, why, how you tested it, and include Fixes #123 if linked to an issue."
              className="guide-textarea"
            />
          </div>

          <div className="org-actions-row">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Checking draft...' : 'Check draft PR'}
            </button>
            <button type="button" onClick={handleLoadDemo} disabled={loading} className="text-link">
              Try demo compare link
            </button>
          </div>
        </form>

        {error && (
          <div className="error-note error-with-action" role="alert">
            <span>{error}</span>
            <button type="button" className="text-link" onClick={handleSubmit}>
              Retry
            </button>
          </div>
        )}
      </section>

      {loading && (
        <div className="status-panel" role="status" aria-live="polite">
          <p className="status-title">Checking your branch against the base branch...</p>
          <p className="subtle-note">Reading changed files, repo rules, and any CI checks on the head commit.</p>
        </div>
      )}

      {!loading && result && (
        <section className="single-column-flow" aria-label="Draft PR check results">
          <div className="pr-meta-header">
            <div className="repo-title-line">
              <h3 className="repo-name">
                <span className="code-inline">{result.repo.fullName}</span>
              </h3>
              {result.isDemo && <span className="tag-demo">Demo data</span>}
              <span className="tag-neutral">
                {result.compare.base}...{result.compare.head}
              </span>
            </div>
            <p className="repo-stats">
              {result.compare.filesReturnedCount} changed file{result.compare.filesReturnedCount === 1 ? '' : 's'}
              {' · '}
              {result.compare.totalCommits} commit{result.compare.totalCommits === 1 ? '' : 's'}
              {' · '}
              <a href={result.compare.htmlUrl} target="_blank" rel="noreferrer" className="text-link">
                Open compare on GitHub
              </a>
            </p>
            {result.isDemo && result.demoLabel && <p className="demo-banner">{result.demoLabel}</p>}
            {result.compare.filesTruncated && (
              <p className="demo-banner" role="alert">
                GitHub returned only the first 300 changed files for this comparison. Test and doc file checks may be incomplete.
              </p>
            )}
          </div>

          <h4 className="section-heading section-spacing">5-rule readiness check</h4>
          <ul className="ruled-list">
            {result.readiness.checks.map((item) => {
              const meta = PRE_PR_STATUS_META[item.status] || PRE_PR_STATUS_META.missing;
              return (
                <li key={item.id} className="ruled-row check-row">
                  <div className="check-row-top">
                    <span className="check-label">{item.label}</span>
                    <span className={`check-status ${meta.className}`}>{meta.text}</span>
                  </div>
                  <p className="check-summary">{item.summary}</p>
                  {item.howToFix && (
                    <p className="check-fix">
                      <strong>How to fix:</strong> {item.howToFix}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          {result.readiness.rulesApplied && (
            <p className="subtle-note" style={{ marginTop: '12px' }}>
              Repo rules applied: min description {result.readiness.rulesApplied.minDescriptionLength} chars
              {' · '}linked issue {result.readiness.rulesApplied.requireLinkedIssue ? 'required' : 'optional'}
              {' · '}tests {result.readiness.rulesApplied.requireTests ? 'required' : 'optional'}
              {' · '}docs {result.readiness.rulesApplied.requireDocsCheck ? 'checked' : 'optional'}.
            </p>
          )}
        </section>
      )}

      {!loading && !result && !error && (
        <div className="empty-state">
          <p>Paste a GitHub compare link above and click <strong>Check draft PR</strong>, or use the demo example.</p>
        </div>
      )}
    </div>
  );
}
