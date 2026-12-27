import React, { useEffect, useRef, useState } from 'react';
import { checkIssueAvailability } from '../api/client.js';

const AVAILABILITY_META = {
  free: { className: 'status-pass' },
  possibly_taken: { className: 'status-warn' },
  taken: { className: 'status-missing' },
};

function formatCheckedDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function IssueGuideView({ data, repoUrl, loading, error, onBack, onCheckPr }) {
  const [availability, setAvailability] = useState(null);
  const [availLoading, setAvailLoading] = useState(false);
  const [availError, setAvailError] = useState('');
  const [copied, setCopied] = useState(false);
  const availReqIdRef = useRef(0);

  const issueNumber = data?.issue?.number;

  async function runAvailabilityCheck(targetUrl, targetIssueNumber) {
    if (!targetUrl || !targetIssueNumber) return;
    const reqId = ++availReqIdRef.current;
    setAvailLoading(true);
    setAvailError('');
    setCopied(false);
    try {
      const result = await checkIssueAvailability(targetUrl, targetIssueNumber);
      if (reqId !== availReqIdRef.current) return;
      setAvailability(result);
    } catch (err) {
      if (reqId !== availReqIdRef.current) return;
      setAvailError(err.message || 'Could not check issue availability.');
    } finally {
      if (reqId === availReqIdRef.current) {
        setAvailLoading(false);
      }
    }
  }

  useEffect(() => {
    setAvailability(null);
    setAvailError('');
    if (repoUrl && issueNumber) {
      runAvailabilityCheck(repoUrl, issueNumber);
    }
  }, [repoUrl, issueNumber]);

  function handleCopyDraft() {
    if (!availability?.draftComment || !navigator.clipboard) return;
    navigator.clipboard.writeText(availability.draftComment).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  }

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
    return (
      <div className="status-panel">
        <p className="subtle-note">No issue is currently selected.</p>
        <button type="button" onClick={onBack} className="btn-secondary" style={{ marginTop: '10px' }}>
          Back to issues
        </button>
      </div>
    );
  }

  const { repo, issue, guide, isDemo, demoLabel } = data;
  const statusMeta = availability ? (AVAILABILITY_META[availability.statusKey] || AVAILABILITY_META.possibly_taken) : null;

  return (
    <div className="single-column-flow">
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

        {/* Is this issue still free? */}
        <section className="availability-box" aria-labelledby="availability-heading">
          <div className="availability-head">
            <div className="availability-title-row">
              <h3 id="availability-heading" className="section-heading">Is this issue still free?</h3>
              {availability && (
                <span className={`check-status ${statusMeta.className}`}>
                  {availability.status}
                </span>
              )}
              {availability?.isDemo && <span className="tag-demo">Demo example</span>}
            </div>
            <button
              type="button"
              onClick={() => runAvailabilityCheck(repoUrl, issue.number)}
              disabled={availLoading}
              className="btn-secondary availability-refresh-btn"
            >
              {availLoading ? 'Checking...' : 'Check again'}
            </button>
          </div>

          {availLoading && (
            <p className="subtle-note" role="status">
              Checking assignees, linked open pull requests, and recent comments...
            </p>
          )}

          {availError && (
            <p className="error-note" role="alert">{availError}</p>
          )}

          {!availLoading && availability && (
            <div className="availability-body">
              <p className="availability-reason">{availability.reason}</p>
              <p className="subtle-note">
                Checked: {formatCheckedDate(availability.checkedAt)}
                {availability.cached ? ` · cached (${availability.cacheSource})` : ''}
              </p>

              <ul className="availability-evidence">
                <li>
                  <strong>Assignees:</strong>{' '}
                  {availability.evidence.assignees.length > 0 ? (
                    availability.evidence.assignees.map((a) => (
                      <a key={a.login} href={a.url} target="_blank" rel="noreferrer" className="text-link evidence-link">
                        @{a.login}
                      </a>
                    ))
                  ) : (
                    <span>None</span>
                  )}
                </li>
                <li>
                  <strong>Linked open pull requests:</strong>{' '}
                  {availability.evidence.linkedOpenPrs.length > 0 ? (
                    availability.evidence.linkedOpenPrs.map((pr) => (
                      <a key={pr.number} href={pr.url} target="_blank" rel="noreferrer" className="text-link evidence-link">
                        #{pr.number} {pr.title}{pr.draft ? ' (draft)' : ''}
                      </a>
                    ))
                  ) : (
                    <span>
                      {availability.evidence.timelineChecked ? 'None found' : 'Timeline unavailable'}
                    </span>
                  )}
                </li>
                <li>
                  <strong>Recent claiming comments ({availability.evidence.totalCommentsScanned} scanned):</strong>{' '}
                  {availability.evidence.claimComments.length > 0 ? (
                    <ul className="claim-comment-list">
                      {availability.evidence.claimComments.map((c, idx) => (
                        <li key={idx} className="claim-comment-item">
                          <span className="code-inline">@{c.author}</span>
                          {c.createdAt ? <span className="subtle-note"> ({formatCheckedDate(c.createdAt)})</span> : null}
                          {': '}
                          &ldquo;{c.excerpt}&rdquo;
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span>None detected</span>
                  )}
                </li>
              </ul>

              {availability.draftComment && (
                <div className="availability-draft">
                  <p className="availability-draft-title">Draft polite comment (not posted)</p>
                  <p className="availability-draft-text">{availability.draftComment}</p>
                  <div className="availability-draft-actions">
                    <button type="button" onClick={handleCopyDraft} className="text-link">
                      {copied ? 'Copied' : 'Copy comment'}
                    </button>
                    <span className="subtle-note">Review and post manually on GitHub if you decide to ask.</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="guide-section">
          <h3 className="section-heading">Simple explanation</h3>
          <p className="body-copy">{guide.simpleExplanation}</p>
        </section>

        <section className="guide-section">
          <div className="trail-heading-line">
            <h3 className="section-heading">Relevant files</h3>
            <span className="tag-sample">Suggestion to verify</span>
          </div>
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
    </div>
  );
}
