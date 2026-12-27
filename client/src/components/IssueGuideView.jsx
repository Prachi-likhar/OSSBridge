import React from 'react';
import { MarginNote } from './MarginNote.jsx';

export function IssueGuideView({ data, loading, error, onBack, onCheckPr }) {
  if (loading) {
    return (
      <div className="status-panel" role="status" aria-live="polite">
        <p className="status-title">Preparing issue guide...</p>
        <p className="subtle-note">Fetching issue comments, README excerpt, and repository file tree to cite real paths.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="status-panel">
        <p className="error-note" role="alert">{error}</p>
        <button type="button" onClick={onBack} className="btn-secondary">
          Back to issues
        </button>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { repo, issue, guide, isDemo, demoLabel } = data;

  return (
    <div className="guide-grid">
      <article className="main-column">
        <div className="breadcrumb-row">
          <button type="button" onClick={onBack} className="text-link">
            Back to {repo.fullName} issues
          </button>
          {isDemo && <span className="tag-demo">Demo data</span>}
          <span className="tag-neutral">
            {guide.aiMode === 'live' ? `AI guide (${guide.model})` : 'Grounded fallback'}
          </span>
        </div>

        <header className="issue-header">
          <p className="issue-kicker">
            <span className="code-inline">{repo.fullName}</span> · <span className="issue-num">#{issue.number}</span>
          </p>
          <h2 className="issue-page-title">{issue.title}</h2>
          <div className="label-list">
            {(issue.labels || []).map((label) => (
              <span key={label} className="issue-label">
                {label}
              </span>
            ))}
            <a href={issue.htmlUrl} target="_blank" rel="noreferrer" className="text-link">
              View issue on GitHub
            </a>
          </div>
          {isDemo && demoLabel && <p className="demo-banner">{demoLabel}</p>}
          {guide.note && <p className="subtle-note">{guide.note}</p>}
        </header>

        <section className="guide-section">
          <h3 className="section-heading">Simple explanation</h3>
          <p className="body-copy">{guide.simpleExplanation}</p>
        </section>

        <section className="guide-section">
          <h3 className="section-heading">Likely files to inspect</h3>
          {guide.likelyFiles && guide.likelyFiles.length > 0 ? (
            <ul className="ruled-list">
              {guide.likelyFiles.map((file) => (
                <li key={file.path} className="ruled-row">
                  <code className="file-path-code">{file.path}</code>
                  <p className="file-reason">{file.reason}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-state">
              <p>
                {guide.likelyFilesNote || 'Not found — no exact file paths could be verified in the repository tree.'}
              </p>
            </div>
          )}
        </section>

        <section className="guide-section">
          <h3 className="section-heading">Step-by-step checklist</h3>
          <ol className="checklist-list">
            {(guide.checklist || []).map((item, idx) => (
              <li key={idx} className="checklist-item">
                <span className="check-index">{idx + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="guide-section">
          <h3 className="section-heading">Testing advice</h3>
          <p className="body-copy">{guide.testingAdvice}</p>
        </section>

        <div className="next-step-bar">
          <div>
            <p className="next-step-title">Finished your branch?</p>
            <p className="subtle-note">Check your pull request description, linked issue, tests, docs, and CI before requesting review.</p>
          </div>
          <button type="button" onClick={onCheckPr} className="btn-primary">
            Open PR readiness check
          </button>
        </div>
      </article>

      <div className="margin-column">
        <MarginNote title="Only cited paths">
          Every file listed here is checked against the repository tree returned by GitHub. If no path matches, we report "not found" rather than guessing.
        </MarginNote>
        <MarginNote title="Before opening a PR">
          Link this issue with <span className="code-inline">Fixes #{issue.number}</span> in your PR body and mention the exact command you ran to verify it.
        </MarginNote>
      </div>
    </div>
  );
}
