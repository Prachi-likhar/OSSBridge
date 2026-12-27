import React, { useEffect, useState } from 'react';
import {
  checkPullRequest,
  fetchDemoBundle,
  fetchHealth,
  loadIssueGuide,
  loadRepository,
  matchIssues,
  matchOrganisations,
} from './api/client.js';
import { BridgeGuide } from './components/BridgeGuide.jsx';
import { IssueGuideView } from './components/IssueGuideView.jsx';
import { IssueList } from './components/IssueList.jsx';
import { OrgMatchView } from './components/OrgMatchView.jsx';
import { PrCheckView } from './components/PrCheckView.jsx';

const DEMO_REPO_URL = 'https://github.com/demo/field-notes-cli';
const DEMO_PR_URL = 'https://github.com/demo/field-notes-cli/pull/63';

export default function App() {
  const [activeTab, setActiveTab] = useState('repo'); // 'repo' | 'org' | 'issue' | 'pr'
  const [health, setHealth] = useState(null);

  // Step 1: Repo state
  const [repoUrl, setRepoUrl] = useState(DEMO_REPO_URL);
  const [activeRepoUrl, setActiveRepoUrl] = useState(DEMO_REPO_URL);
  const [repoData, setRepoData] = useState(null);
  const [repoLoading, setRepoLoading] = useState(true);
  const [repoError, setRepoError] = useState('');

  // Step 2: Skill match state
  const [skills, setSkills] = useState('JavaScript, testing, documentation');
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState('');
  const [matchResult, setMatchResult] = useState(null);

  // After Step 2: Org Match state
  const [orgSkills, setOrgSkills] = useState('JavaScript, Python');
  const [orgInterests, setOrgInterests] = useState('web, documentation, testing');
  const [orgLoading, setOrgLoading] = useState(false);
  const [orgError, setOrgError] = useState('');
  const [orgData, setOrgData] = useState(null);

  // Bridge Guide drawer state (available on repo and issue pages)
  const [guideOpen, setGuideOpen] = useState(false);

  // Step 3: Issue guide state
  const [issueData, setIssueData] = useState(null);
  const [issueLoading, setIssueLoading] = useState(false);
  const [issueError, setIssueError] = useState('');

  // Steps 4-6: PR check state
  const [prUrl, setPrUrl] = useState(DEMO_PR_URL);
  const [prData, setPrData] = useState(null);
  const [prLoading, setPrLoading] = useState(false);
  const [prError, setPrError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const [demo, h] = await Promise.all([
          fetchDemoBundle(),
          fetchHealth().catch(() => null),
        ]);
        if (cancelled) return;
        setHealth(h);
        setRepoData({
          isDemo: true,
          demoLabel: demo.demoLabel,
          repo: demo.repo,
          issues: demo.issues,
          cached: false,
          cacheSource: 'demo',
        });
        setRepoError('');
      } catch (err) {
        if (!cancelled) {
          setRepoError(err.message || 'Could not reach the API server. Start the backend on port 4000.');
        }
      } finally {
        if (!cancelled) {
          setRepoLoading(false);
        }
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLoadRepo(e) {
    e.preventDefault();
    setRepoLoading(true);
    setRepoError('');
    setMatchResult(null);
    setMatchError('');
    setActiveTab('repo');
    try {
      const data = await loadRepository(repoUrl);
      setRepoData(data);
      setActiveRepoUrl(data.isDemo ? DEMO_REPO_URL : data.repo.htmlUrl);
    } catch (err) {
      setRepoError(err.message || 'Could not load repository.');
    } finally {
      setRepoLoading(false);
    }
  }

  async function handleUseDemoRepo() {
    setRepoUrl(DEMO_REPO_URL);
    setRepoLoading(true);
    setRepoError('');
    setMatchResult(null);
    setMatchError('');
    setActiveTab('repo');
    try {
      const data = await loadRepository(DEMO_REPO_URL);
      setRepoData(data);
      setActiveRepoUrl(DEMO_REPO_URL);
    } catch (err) {
      setRepoError(err.message || 'Could not load demo repository.');
    } finally {
      setRepoLoading(false);
    }
  }

  async function handleMatchSubmit(e) {
    e.preventDefault();
    setMatching(true);
    setMatchError('');
    try {
      const result = await matchIssues(activeRepoUrl, skills);
      setMatchResult(result);
    } catch (err) {
      setMatchError(err.message || 'Could not match issues.');
    } finally {
      setMatching(false);
    }
  }

  async function handleOrgMatchSubmit(e) {
    e.preventDefault();
    setOrgLoading(true);
    setOrgError('');
    try {
      const result = await matchOrganisations(orgSkills, orgInterests);
      setOrgData(result);
    } catch (err) {
      setOrgError(err.message || 'Could not match organisations.');
    } finally {
      setOrgLoading(false);
    }
  }

  async function handleInspectOrgRepo(url) {
    setRepoUrl(url);
    setRepoLoading(true);
    setRepoError('');
    setMatchResult(null);
    setMatchError('');
    setActiveTab('repo');
    try {
      const data = await loadRepository(url);
      setRepoData(data);
      setActiveRepoUrl(data.isDemo ? DEMO_REPO_URL : data.repo.htmlUrl);
    } catch (err) {
      setRepoError(err.message || 'Could not load repository.');
    } finally {
      setRepoLoading(false);
    }
  }

  function openOrgMatchTab() {
    setActiveTab('org');
  }

  async function handleOpenIssue(issueNumber) {
    setActiveTab('issue');
    setIssueLoading(true);
    setIssueError('');
    setIssueData(null);
    try {
      const data = await loadIssueGuide(activeRepoUrl, issueNumber);
      setIssueData(data);
    } catch (err) {
      setIssueError(err.message || 'Could not load issue guide.');
    } finally {
      setIssueLoading(false);
    }
  }

  async function handleCheckPr(urlToCheck) {
    setPrLoading(true);
    setPrError('');
    try {
      const data = await checkPullRequest(urlToCheck);
      setPrData(data);
    } catch (err) {
      setPrError(err.message || 'Could not inspect pull request.');
    } finally {
      setPrLoading(false);
    }
  }

  function handlePrSubmit(e) {
    e.preventDefault();
    handleCheckPr(prUrl);
  }

  function handleLoadDemoPr() {
    setPrUrl(DEMO_PR_URL);
    handleCheckPr(DEMO_PR_URL);
  }

  function openPrTab() {
    setActiveTab('pr');
    if (!prData && !prLoading) {
      handleLoadDemoPr();
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="brand-group">
          <button
            type="button"
            className="brand-title"
            onClick={() => setActiveTab('repo')}
          >
            OpenSource Bridge
          </button>
          <p className="brand-tagline">Better contributors. Happier maintainers.</p>
        </div>

        <nav className="primary-nav" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => setActiveTab('repo')}
            className={`nav-tab ${activeTab === 'repo' || activeTab === 'issue' ? 'nav-tab-active' : ''}`}
          >
            Issue finder
          </button>
          <button
            type="button"
            onClick={openOrgMatchTab}
            className={`nav-tab ${activeTab === 'org' ? 'nav-tab-active' : ''}`}
          >
            Org match
          </button>
          <button
            type="button"
            onClick={openPrTab}
            className={`nav-tab ${activeTab === 'pr' ? 'nav-tab-active' : ''}`}
          >
            PR readiness & trail
          </button>
        </nav>
      </header>

      <main>
        {activeTab === 'repo' && (
          <>
            <section className="repo-entry" aria-labelledby="entry-heading">
              <h1 id="entry-heading" className="entry-heading">
                Find a first issue you can finish, and send a pull request maintainers can review quickly.
              </h1>
              <p className="entry-sub">
                Paste any public GitHub repository URL to inspect open issues, match them to your skills, and read a grounded starter guide.
              </p>

              <form onSubmit={handleLoadRepo} className="inline-form">
                <label htmlFor="repo-url-input" className="sr-only">
                  Public GitHub repository URL
                </label>
                <input
                  id="repo-url-input"
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="field-input"
                />
                <button type="submit" disabled={repoLoading} className="btn-primary">
                  {repoLoading ? 'Loading issues...' : 'Load open issues'}
                </button>
                <button type="button" onClick={handleUseDemoRepo} disabled={repoLoading} className="btn-secondary">
                  Example result
                </button>
              </form>

              <div className="quick-examples">
                <span>Try a live repo:</span>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setRepoUrl('https://github.com/expressjs/express')}
                >
                  expressjs/express
                </button>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setRepoUrl('https://github.com/sindresorhus/got')}
                >
                  sindresorhus/got
                </button>
              </div>

              {repoError && (
                <p className="error-note" role="alert">
                  {repoError}
                </p>
              )}
            </section>

            {repoLoading && (
              <div className="status-panel" role="status" aria-live="polite">
                <p className="status-title">Loading repository...</p>
                <p className="subtle-note">Fetching open issues from GitHub (pull requests are excluded).</p>
              </div>
            )}

            {!repoLoading && repoData && (
              <IssueList
                repo={repoData.repo}
                isDemo={repoData.isDemo}
                demoLabel={repoData.demoLabel}
                issues={repoData.issues}
                skills={skills}
                onSkillsChange={setSkills}
                onMatchSubmit={handleMatchSubmit}
                matching={matching}
                matchError={matchError}
                matchResult={matchResult}
                onOpenIssue={handleOpenIssue}
                onOpenOrgMatch={openOrgMatchTab}
                cacheMeta={{ cached: repoData.cached, cacheSource: repoData.cacheSource }}
              />
            )}
          </>
        )}

        {activeTab === 'org' && (
          <OrgMatchView
            skills={orgSkills}
            interests={orgInterests}
            onSkillsChange={setOrgSkills}
            onInterestsChange={setOrgInterests}
            onSubmit={handleOrgMatchSubmit}
            loading={orgLoading}
            error={orgError}
            data={orgData}
            onInspectRepo={handleInspectOrgRepo}
          />
        )}

        {activeTab === 'issue' && (
          <IssueGuideView
            data={issueData}
            loading={issueLoading}
            error={issueError}
            onBack={() => setActiveTab('repo')}
            onCheckPr={openPrTab}
          />
        )}

        {activeTab === 'pr' && (
          <PrCheckView
            prUrl={prUrl}
            onPrUrlChange={setPrUrl}
            onSubmit={handlePrSubmit}
            onLoadDemoPr={handleLoadDemoPr}
            loading={prLoading}
            error={prError}
            data={prData}
          />
        )}
      </main>

      <footer className="site-footer">
        <span>OpenSource Bridge · Better contributors. Happier maintainers.</span>
        <span>
          {health
            ? `Cache: ${health.db?.state || 'memory'} · LLM: ${health.llmConfigured ? 'configured' : 'fallback mode'}`
            : 'API status unavailable'}
        </span>
      </footer>

      {(activeTab === 'repo' || activeTab === 'issue') && repoData && (
        <BridgeGuide
          isOpen={guideOpen}
          onToggle={() => setGuideOpen((open) => !open)}
          repoUrl={activeRepoUrl}
          repoFullName={activeTab === 'issue' && issueData ? issueData.repo.fullName : repoData.repo.fullName}
          issueNumber={activeTab === 'issue' && issueData ? issueData.issue.number : null}
          issueTitle={activeTab === 'issue' && issueData ? issueData.issue.title : null}
        />
      )}
    </div>
  );
}
