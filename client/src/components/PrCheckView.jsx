import React, { useState } from 'react';
import { ContributionTrail } from './ContributionTrail.jsx';
import { PrePrCheckView } from './PrePrCheckView.jsx';

const CHECK_STATUS_LABEL = {
  pass: { text: 'Passed', className: 'status-pass' },
  not_checked: { text: 'Not checked', className: 'status-warn' },
  warn: { text: 'Needs fixing', className: 'status-warn' },
  missing: { text: 'Needs fixing', className: 'status-missing' },
};

export function PrCheckView({
  prUrl,
  onPrUrlChange,
  onSubmit,
  onLoadDemoPr,
  loading,
  error,
  data,
}) {
  const [viewMode, setViewMode] = useState('contributor');
  const [checkMode, setCheckMode] = useState('existing'); // 'existing' | 'pre-pr'

  if (checkMode === 'pre-pr') {
    return (
      <div className="pr-view">
        <div className="view-switch" role="tablist" aria-label="Check mode" style={{ marginTop: 0, marginBottom: '16px' }}>
          <button
            type="button"
            role="tab"
            aria-selected={false}
            onClick={() => setCheckMode('existing')}
            className="view-tab"
          >
            Opened pull request
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={true}
            onClick={() => setCheckMode('pre-pr')}
            className="view-tab view-tab-active"
          >
            Check before opening
          </button>
        </div>
        <PrePrCheckView />
      </div>
    );
  }

  return (
    <div className="pr-view">
      <div className="view-switch" role="tablist" aria-label="Check mode" style={{ marginTop: 0, marginBottom: '16px' }}>
        <button
          type="button"
          role="tab"
          aria-selected={true}
          onClick={() => setCheckMode('existing')}
          className="view-tab view-tab-active"
        >
          Opened pull request
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={false}
          onClick={() => setCheckMode('pre-pr')}
          className="view-tab"
        >
          Check before opening
        </button>
      </div>
      <section className="pr-input-band" aria-labelledby="pr-check-heading">
        <h2 id="pr-check-heading" className="page-section-title">Pull request readiness check</h2>
        <p className="section-sub">
          Checks description, linked issue, tests, docs, and CI status with deterministic rules, then summarizes the diff for faster review.
        </p>

        <form onSubmit={onSubmit} className="inline-form" noValidate>
          <label htmlFor="pr-url-input" className="sr-only">
            GitHub pull request URL
          </label>
          <input
            id="pr-url-input"
            type="text"
            inputMode="url"
            value={prUrl}
            onChange={(e) => onPrUrlChange(e.target.value)}
            placeholder="https://github.com/owner/repo/pull/123"
            className="field-input"
          />
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Checking PR...' : 'Check pull request'}
          </button>
          <button type="button" onClick={onLoadDemoPr} disabled={loading} className="btn-secondary">
            Try demo PR
          </button>
        </form>

        {error && (
          <div className="error-note error-with-action" role="alert">
            <span>{error}</span>
            <button type="button" className="text-link" onClick={onSubmit}>
              Retry
            </button>
          </div>
        )}
      </section>

      {loading && (
        <div className="status-panel" role="status" aria-live="polite">
          <p className="status-title">Inspecting pull request...</p>
          <p className="subtle-note">Reading changed files, linked issue, commits, reviews, and CI check runs from GitHub.</p>
        </div>
      )}

      {!loading && data && (
        <div className="single-column-flow">
          <div className="main-column">
            <div className="pr-meta-header">
              <div className="repo-title-line">
                <h3 className="repo-name">
                  <span className="issue-num">#{data.pr.number}</span> {data.pr.title}
                </h3>
                {data.isDemo && <span className="tag-demo">Demo data</span>}
                <span className="tag-neutral">
                  {data.readiness.passedCount}/{data.readiness.totalCount} checks passed
                </span>
              </div>
              <p className="repo-stats">
                <span className="code-inline">{data.repo.fullName}</span>
                {' · '}
                by <span className="code-inline">{data.pr.author}</span>
                {' · '}
                <span className="code-inline">+{data.pr.additions} / -{data.pr.deletions}</span>
                {' · '}
                <a href={data.pr.htmlUrl} target="_blank" rel="noreferrer" className="text-link">
                  View PR on GitHub
                </a>
              </p>
              {data.isDemo && data.demoLabel && <p className="demo-banner">{data.demoLabel}</p>}
            </div>

            {/* Step 6: Contribution trail (the one memorable visual) */}
            <ContributionTrail trail={data.readiness.trail} />

            {/* View mode toggle: Contributor readiness vs Maintainer view */}
            <div className="view-switch" role="tablist" aria-label="Review perspective">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'contributor'}
                onClick={() => setViewMode('contributor')}
                className={`view-tab ${viewMode === 'contributor' ? 'view-tab-active' : ''}`}
              >
                Contributor checklist
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'maintainer'}
                onClick={() => setViewMode('maintainer')}
                className={`view-tab ${viewMode === 'maintainer' ? 'view-tab-active' : ''}`}
              >
                Maintainer view
              </button>
            </div>

            {viewMode === 'contributor' ? (
              <section aria-label="PR readiness checks" className="guide-section">
                <h4 className="section-heading">Rule-based readiness checks</h4>
                <ul className="ruled-list">
                  {data.readiness.checks.map((item) => {
                    const meta = CHECK_STATUS_LABEL[item.status] || CHECK_STATUS_LABEL.missing;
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

                <div className="summary-block">
                  <div className="summary-head">
                    <h4 className="section-heading">Summary</h4>
                    <span className="tag-neutral">
                      {data.aiSummary.aiMode === 'live'
                        ? `AI summary (${data.aiSummary.model})`
                        : 'Rule-based summary fallback'}
                    </span>
                  </div>
                  <p className="body-copy">{data.aiSummary.summary}</p>
                  {data.aiSummary.note && <p className="subtle-note">{data.aiSummary.note}</p>}
                </div>
              </section>
            ) : (
              <section aria-label="Maintainer review view" className="guide-section">
                <div className="summary-block">
                  <div className="summary-head">
                    <h4 className="section-heading">PR summary for maintainer</h4>
                    <span className="tag-neutral">
                      {data.aiSummary.aiMode === 'live'
                        ? `AI summary (${data.aiSummary.model})`
                        : 'Rule-based summary fallback'}
                    </span>
                  </div>
                  <p className="body-copy">{data.aiSummary.summary}</p>
                </div>

                <h4 className="section-heading">Missing information</h4>
                {data.readiness.missingItems.length === 0 ? (
                  <p className="passed-note">All 5 baseline readiness checks passed. No missing metadata detected.</p>
                ) : (
                  <ul className="ruled-list">
                    {data.readiness.missingItems.map((item) => (
                      <li key={item.id} className="ruled-row">
                        <div className="check-row-top">
                          <span className="check-label">{item.label}</span>
                          <span className="check-status status-missing">Missing / incomplete</span>
                        </div>
                        <p className="check-summary">{item.summary}</p>
                      </li>
                    ))}
                  </ul>
                )}

                <h4 className="section-heading section-spacing">Suggested actions</h4>
                <ol className="checklist-list">
                  {data.readiness.suggestedActions.map((action, idx) => (
                    <li key={idx} className="checklist-item">
                      <span className="check-index">{idx + 1}.</span>
                      <span>{action}</span>
                    </li>
                  ))}
                </ol>

                <h4 className="section-heading section-spacing">Contribution evidence graph</h4>
                {Array.isArray(data.readiness.evidenceGraph) && (
                  <ul className="ruled-list">
                    {data.readiness.evidenceGraph.map((node) => (
                      <li key={node.id} className="ruled-row">
                        <div className="check-row-top">
                          <span className="check-label">{node.title}</span>
                          <span
                            className={`check-status ${
                              node.state === 'present'
                                ? 'status-pass'
                                : node.state === 'failed'
                                ? 'status-missing'
                                : 'status-warn'
                            }`}
                          >
                            {node.state === 'present' ? 'Recorded' : node.state === 'failed' ? 'Needs fix' : 'Not recorded'}
                          </span>
                        </div>
                        <p className="check-summary">{node.detail}</p>
                      </li>
                    ))}
                  </ul>
                )}

                <h4 className="section-heading section-spacing">Changed files breakdown</h4>
                <div className="file-breakdown">
                  <p>
                    <strong>Code:</strong>{' '}
                    {data.readiness.fileBreakdown.codeFiles.length > 0
                      ? data.readiness.fileBreakdown.codeFiles.slice(0, 6).map((f) => (
                          <code key={f} className="code-inline file-chip">{f}</code>
                        ))
                      : 'None'}
                  </p>
                  <p>
                    <strong>Tests:</strong>{' '}
                    {data.readiness.fileBreakdown.testFiles.length > 0
                      ? data.readiness.fileBreakdown.testFiles.slice(0, 6).map((f) => (
                          <code key={f} className="code-inline file-chip">{f}</code>
                        ))
                      : 'None'}
                  </p>
                  <p>
                    <strong>Docs:</strong>{' '}
                    {data.readiness.fileBreakdown.docFiles.length > 0
                      ? data.readiness.fileBreakdown.docFiles.slice(0, 6).map((f) => (
                          <code key={f} className="code-inline file-chip">{f}</code>
                        ))
                      : 'None'}
                  </p>
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {!loading && !data && !error && (
        <div className="empty-state">
          <p>Paste any public GitHub pull request URL above, or click <strong>Try demo PR</strong> to inspect an example report.</p>
        </div>
      )}
    </div>
  );
}
