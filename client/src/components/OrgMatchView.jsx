import React from 'react';
import { MarginNote } from './MarginNote.jsx';

export function OrgMatchView({
  skills,
  interests,
  onSkillsChange,
  onInterestsChange,
  onSubmit,
  loading,
  error,
  data,
  onInspectRepo,
}) {
  return (
    <div className="pr-view">
      <section className="pr-input-band" aria-labelledby="org-match-heading">
        <h2 id="org-match-heading" className="page-section-title">Org match</h2>
        <p className="section-sub">
          Enter your skills and interests to find 3 to 5 GitHub organisations from a seeded list of 15 well-known projects. Matched transparently by repo language and topics fetched live from the GitHub API.
        </p>

        <form onSubmit={onSubmit} className="org-match-form">
          <div className="org-field-row">
            <div className="org-field">
              <label htmlFor="org-skills-input" className="field-label">
                Skills (languages, tools)
              </label>
              <input
                id="org-skills-input"
                type="text"
                value={skills}
                onChange={(e) => onSkillsChange(e.target.value)}
                placeholder="Python, JavaScript, TypeScript, testing"
                className="field-input field-input-full"
              />
            </div>

            <div className="org-field">
              <label htmlFor="org-interests-input" className="field-label">
                Interests (domains, topics)
              </label>
              <input
                id="org-interests-input"
                type="text"
                value={interests}
                onChange={(e) => onInterestsChange(e.target.value)}
                placeholder="web, documentation, machine learning, math"
                className="field-input field-input-full"
              />
            </div>
          </div>

          <div className="org-actions-row">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Fetching GitHub orgs...' : 'Find matching organisations'}
            </button>
            <div className="quick-examples">
              <span>Quick try:</span>
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  onSkillsChange('Python, testing');
                  onInterestsChange('math, machine learning');
                }}
              >
                Python + math
              </button>
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  onSkillsChange('JavaScript, TypeScript');
                  onInterestsChange('web, documentation');
                }}
              >
                JavaScript + web
              </button>
            </div>
          </div>
        </form>

        {error && (
          <p className="error-note" role="alert">
            {error}
          </p>
        )}
      </section>

      {loading && (
        <div className="status-panel" role="status" aria-live="polite">
          <p className="status-title">Fetching organisation repositories from GitHub...</p>
          <p className="subtle-note">
            Loading live languages, topics, and open beginner issues for the top matching seeded projects. Results are cached to respect GitHub rate limits.
          </p>
        </div>
      )}

      {!loading && data && (
        <div className="guide-grid">
          <div className="main-column">
            <div className="section-row-header">
              <h3 className="section-heading">
                Suggested organisations ({data.matches.length})
              </h3>
              <span className="tag-neutral">
                {data.cached ? `Cached (${data.cacheSource})` : 'Live from GitHub'} · {data.loadedFromGitHubCount}/{data.seededCount} loaded
              </span>
            </div>

            {data.matches.length === 0 ? (
              <div className="empty-state">
                <p>No organisations could be loaded from GitHub right now. Try again shortly.</p>
              </div>
            ) : (
              <ul className="ruled-list">
                {data.matches.map((item) => (
                  <li key={item.orgLogin} className="ruled-row org-row">
                    <div className="org-row-head">
                      <div>
                        <h4 className="org-name">
                          <a href={item.orgUrl} target="_blank" rel="noreferrer" className="text-link org-link">
                            {item.orgLogin}
                          </a>
                          <span className="org-slash"> / </span>
                          <a href={item.repo.url} target="_blank" rel="noreferrer" className="code-inline org-repo-link">
                            {item.repo.fullName}
                          </a>
                        </h4>
                        {item.repo.description && (
                          <p className="org-desc">{item.repo.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onInspectRepo(item.repo.url)}
                        className="btn-secondary"
                      >
                        Open in issue finder
                      </button>
                    </div>

                    <p className="match-reason">
                      <strong>Why suggested:</strong> {item.reason}
                    </p>

                    <div className="org-skills-line">
                      <span className="org-skill-group">
                        <span className="skill-group-label">Matching skills:</span>{' '}
                        {item.matchingSkills.length > 0 ? (
                          item.matchingSkills.map((s) => (
                            <span key={s} className="skill-tag skill-tag-match">{s}</span>
                          ))
                        ) : (
                          <span className="subtle-note">None directly matched</span>
                        )}
                      </span>

                      <span className="org-skill-group">
                        <span className="skill-group-label">Skills still missing:</span>{' '}
                        {item.missingSkills.length > 0 ? (
                          item.missingSkills.map((s) => (
                            <span key={s} className="skill-tag skill-tag-missing">{s}</span>
                          ))
                        ) : (
                          <span className="subtle-note">None identified from repo metadata</span>
                        )}
                      </span>
                    </div>

                    <div className="org-beginner-issues">
                      <p className="skill-group-label">
                        Open beginner issues ({item.repo.language} · {item.repo.openIssuesCount} total open on GitHub)
                      </p>
                      {item.beginnerIssues && item.beginnerIssues.length > 0 ? (
                        <ul className="mini-issue-list">
                          {item.beginnerIssues.map((issue) => (
                            <li key={issue.number} className="mini-issue-row">
                              <span className="issue-num">#{issue.number}</span>
                              <a
                                href={issue.htmlUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-link mini-issue-link"
                              >
                                {issue.title}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="subtle-note">
                          {item.issuesFetchNote || 'No open issues labelled "good first issue" found.'}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="margin-column">
            <MarginNote title="No invented stats">
              Every repo description, primary language, topic, and beginner issue shown here is fetched directly from the GitHub API for our seeded list of 15 organisations. We do not claim GSoC participation.
            </MarginNote>
            <MarginNote title="How matching works">
              Simple deterministic rules: primary language match adds 4 points, each matching topic adds 3 points, and open issues add 1 point. Missing skills list the repo's language or topics you did not enter.
            </MarginNote>
          </div>
        </div>
      )}

      {!loading && !data && !error && (
        <div className="empty-state">
          <p>Enter your skills and interests above to compare them against 15 seeded open-source GitHub organisations.</p>
        </div>
      )}
    </div>
  );
}
