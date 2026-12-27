import React from 'react';

export function IssueList({
  repo,
  isDemo,
  demoLabel,
  issues,
  skills,
  onSkillsChange,
  onMatchSubmit,
  matching,
  matchError,
  matchResult,
  onOpenIssue,
  onOpenOrgMatch,
  cacheMeta,
}) {
  return (
    <div className="single-column-flow">
      <div className="main-column">
        <div className="repo-header">
          <div className="repo-title-line">
            <h2 className="repo-name">{repo.fullName}</h2>
            {isDemo && <span className="tag-demo">Demo data</span>}
            {!isDemo && cacheMeta && (
              <span className="tag-neutral">
                {cacheMeta.cached ? `Cached (${cacheMeta.cacheSource})` : 'Live from GitHub'}
              </span>
            )}
          </div>
          {repo.description && <p className="repo-desc">{repo.description}</p>}
          <p className="repo-stats">
            Language: <span className="code-inline">{repo.language || 'Not specified'}</span>
            {' · '}
            Open issues shown: {issues.length}
            {' · '}
            <a href={repo.htmlUrl} target="_blank" rel="noreferrer" className="text-link">
              View repository
            </a>
          </p>
          {isDemo && demoLabel && (
            <p className="demo-banner">{demoLabel}</p>
          )}
        </div>

        {/* Step 2: Skill matching form */}
        <section className="skills-band" aria-labelledby="skills-heading">
          <h3 id="skills-heading" className="section-heading">Find 3 issues for your skills</h3>
          <p className="section-sub">
            Enter languages, tools, or areas you want to practice (for example: <span className="code-inline">JavaScript, docs, testing</span>).
          </p>
          <form onSubmit={onMatchSubmit} className="inline-form">
            <label htmlFor="skills-input" className="sr-only">
              Your skills or interests
            </label>
            <input
              id="skills-input"
              type="text"
              value={skills}
              onChange={(e) => onSkillsChange(e.target.value)}
              placeholder="JavaScript, React, documentation, unit tests"
              className="field-input"
            />
            <button type="submit" disabled={matching} className="btn-primary">
              {matching ? 'Matching...' : 'Suggest 3 issues'}
            </button>
          </form>

          {matchError && (
            <div className="error-note error-with-action" role="alert">
              <span>{matchError}</span>
              <button type="button" className="text-link" onClick={onMatchSubmit}>
                Retry
              </button>
            </div>
          )}

          {onOpenOrgMatch && (
            <p className="after-step-link">
              Not sure which repository to start with?{' '}
              <button type="button" onClick={onOpenOrgMatch} className="text-link">
                Try Org match (3 to 5 GitHub organisations from our seeded list)
              </button>
            </p>
          )}

          {matchResult && (
            <div className="match-results">
              <div className="match-meta-bar">
                <span>
                  Recommended for <span className="code-inline">{matchResult.skills}</span>
                </span>
                <span className="tag-neutral">
                  {matchResult.aiMode === 'live'
                    ? `AI summary (${matchResult.model})`
                    : 'Rule-based match fallback'}
                </span>
              </div>
              {matchResult.note && <p className="subtle-note">{matchResult.note}</p>}

              {matchResult.recommendations.length === 0 ? (
                <p className="empty-state">No open issues matched these skills.</p>
              ) : (
                <ul className="ruled-list">
                  {matchResult.recommendations.map((rec) => (
                    <li
                      key={rec.number}
                      className="ruled-row ruled-row-clickable recommended-row"
                      onClick={() => onOpenIssue(rec.number)}
                    >
                      <div className="row-head">
                        <span className="issue-num">#{rec.number}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenIssue(rec.number);
                          }}
                          className="row-title-btn"
                        >
                          {rec.title}
                        </button>
                      </div>
                      <p className="match-reason">{rec.reason}</p>
                      <div className="row-footer">
                        <div className="label-list">
                          {(rec.labels || []).slice(0, 4).map((label) => (
                            <span key={label} className="issue-label">
                              {label}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenIssue(rec.number);
                          }}
                          className="text-link"
                        >
                          Read guide
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Step 1: Open issues as ruled rows */}
        <section className="issues-section" aria-labelledby="open-issues-heading">
          <div className="section-row-header">
            <h3 id="open-issues-heading" className="section-heading">Open issues</h3>
            <span className="subtle-count">{issues.length} listed</span>
          </div>

          {issues.length === 0 ? (
            <div className="empty-state">
              <p>No open issues were found for this repository. Try a different public repo URL or explore the demo sample.</p>
            </div>
          ) : (
            <ul className="ruled-list">
              {issues.map((issue) => (
                <li
                  key={issue.number}
                  className="ruled-row ruled-row-clickable"
                  onClick={() => onOpenIssue(issue.number)}
                >
                  <div className="row-head">
                    <span className="issue-num">#{issue.number}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenIssue(issue.number);
                      }}
                      className="row-title-btn"
                    >
                      {issue.title}
                    </button>
                  </div>
                  <div className="row-footer">
                    <div className="label-list">
                      {(issue.labels || []).slice(0, 4).map((label) => (
                        <span key={label} className="issue-label">
                          {label}
                        </span>
                      ))}
                      {(!issue.labels || issue.labels.length === 0) && (
                        <span className="subtle-note">No labels</span>
                      )}
                    </div>
                    <div className="row-right-meta">
                      <span className="subtle-note">
                        {issue.commentsCount} {issue.commentsCount === 1 ? 'comment' : 'comments'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenIssue(issue.number);
                        }}
                        className="text-link"
                      >
                        Read guide
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
