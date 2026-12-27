import React, { useEffect, useRef, useState } from 'react';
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
import { BridgeSvg } from './components/BridgeSvg.jsx';
import { DiscoverView } from './components/DiscoverView.jsx';
import { IssueGuideView } from './components/IssueGuideView.jsx';
import { IssueList } from './components/IssueList.jsx';
import { OrgMatchView } from './components/OrgMatchView.jsx';
import { PrCheckView } from './components/PrCheckView.jsx';
import { ReviewSheet } from './components/ReviewSheet.jsx';

const DEMO_REPO_URL = 'https://github.com/demo/field-notes-cli';
const DEMO_PR_URL = 'https://github.com/demo/field-notes-cli/pull/63';

const SAMPLE_TRAIL = [
  {
    id: 'issue',
    title: 'Issue',
    state: 'present',
    detail: 'Pick an open issue with clear scope and reproduction steps.',
    meta: 'Step 1',
    url: '',
  },
  {
    id: 'code',
    title: 'Code',
    state: 'present',
    detail: 'Make a focused change touching the cited files.',
    meta: 'Step 2',
    url: '',
  },
  {
    id: 'tests',
    title: 'Tests',
    state: 'partial',
    detail: 'Run the test suite and record verification steps.',
    meta: 'Step 3',
    url: '',
  },
  {
    id: 'review',
    title: 'Review',
    state: 'empty',
    detail: 'Open a PR and wait for maintainer feedback.',
    meta: 'Pending',
    url: '',
  },
];

export default function App() {
  const [activeTab, setActiveTabState] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    return ['repo', 'discover', 'org', 'pr'].includes(hash) ? hash : 'repo';
  }); // 'repo' | 'discover' | 'org' | 'issue' | 'pr'
  const [health, setHealth] = useState(null);

  const repoReqIdRef = useRef(0);
  const issueReqIdRef = useRef(0);
  const prReqIdRef = useRef(0);

  function setActiveTab(tab) {
    setActiveTabState(tab);
    const nextHash = `#${tab}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState({ tab }, '', nextHash);
    }
  }

  useEffect(() => {
    function handlePopState() {
      const hash = window.location.hash.replace('#', '');
      if (hash === 'discover' || hash === 'org' || hash === 'pr') {
        setActiveTabState(hash);
      } else if (hash === 'issue') {
        setActiveTabState('issue');
      } else {
        setActiveTabState('repo');
      }
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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
    const reqId = ++repoReqIdRef.current;
    setRepoLoading(true);
    setRepoError('');
    setMatchResult(null);
    setMatchError('');
    setActiveTab('repo');
    try {
      const data = await loadRepository(repoUrl);
      if (reqId !== repoReqIdRef.current) return;
      setRepoData(data);
      setActiveRepoUrl(data.isDemo ? DEMO_REPO_URL : data.repo.htmlUrl);
    } catch (err) {
      if (reqId !== repoReqIdRef.current) return;
      setRepoError(err.message || 'Could not load repository.');
    } finally {
      if (reqId === repoReqIdRef.current) {
        setRepoLoading(false);
      }
    }
  }

  async function handleUseDemoRepo() {
    const reqId = ++repoReqIdRef.current;
    setRepoUrl(DEMO_REPO_URL);
    setRepoLoading(true);
    setRepoError('');
    setMatchResult(null);
    setMatchError('');
    setActiveTab('repo');
    try {
      const data = await loadRepository(DEMO_REPO_URL);
      if (reqId !== repoReqIdRef.current) return;
      setRepoData(data);
      setActiveRepoUrl(DEMO_REPO_URL);
    } catch (err) {
      if (reqId !== repoReqIdRef.current) return;
      setRepoError(err.message || 'Could not load demo repository.');
    } finally {
      if (reqId === repoReqIdRef.current) {
        setRepoLoading(false);
      }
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
    const reqId = ++issueReqIdRef.current;
    setActiveTab('issue');
    setIssueLoading(true);
    setIssueError('');
    setIssueData(null);
    try {
      const data = await loadIssueGuide(activeRepoUrl, issueNumber);
      if (reqId !== issueReqIdRef.current) return;
      setIssueData(data);
    } catch (err) {
      if (reqId !== issueReqIdRef.current) return;
      setIssueError(err.message || 'Could not load issue guide.');
    } finally {
      if (reqId === issueReqIdRef.current) {
        setIssueLoading(false);
      }
    }
  }

  async function handleCheckPr(urlToCheck) {
    const reqId = ++prReqIdRef.current;
    setPrLoading(true);
    setPrError('');
    try {
      const data = await checkPullRequest(urlToCheck);
      if (reqId !== prReqIdRef.current) return;
      setPrData(data);
    } catch (err) {
      if (reqId !== prReqIdRef.current) return;
      setPrError(err.message || 'Could not inspect pull request.');
    } finally {
      if (reqId === prReqIdRef.current) {
        setPrLoading(false);
      }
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

  const showBridgeGuide = (activeTab === 'repo' || activeTab === 'issue') && Boolean(repoData);
  const activeTrail = prData?.readiness?.trail || SAMPLE_TRAIL;
  const isSampleTrail = !prData || Boolean(prData.isDemo);

  const reviewSheetItems = prData?.readiness?.missingItems
    ? prData.readiness.missingItems.map((m) => ({
      id: m.id,
      title: m.label,
      status: m.status === 'warn' ? 'warn' : 'missing',
      statusLabel: m.status === 'warn' ? 'Unverified' : 'Missing',
      detail: m.howToFix || m.summary,
    }))
    : [
      {
        id: 'tests',
        title: 'Tests verification',
        status: 'warn',
        statusLabel: 'Unverified',
        detail: 'Run the repository test suite and record the exact command and result in your PR description.',
      },
      {
        id: 'review',
        title: 'Maintainer review',
        status: 'missing',
        statusLabel: 'Gap',
        detail: 'Open the pull request with a linked issue (Fixes #N) and concise summary before requesting review.',
      },
    ];

  return (
    <div className="layout-root">
      {/* Blueprint-blue hero band */}
      <header className="blueprint-hero">
        <div className="blueprint-inner">
          <div className="hero-top-nav">
            <button
              type="button"
              className="hero-brand-mini"
              onClick={() => setActiveTab('repo')}
            >
              OpenSource Bridge
            </button>
            <nav className="primary-nav" aria-label="Primary navigation">
              <button
                type="button"
                onClick={() => setActiveTab('discover')}
                className={`hero-nav-tab ${activeTab === 'discover' ? 'hero-nav-tab-active' : ''}`}
              >
                Discover Projects
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('repo')}
                className={`hero-nav-tab ${activeTab === 'repo' || activeTab === 'issue' ? 'hero-nav-tab-active' : ''}`}
              >
                Find Contributions
              </button>
              <button
                type="button"
                onClick={openOrgMatchTab}
                className={`hero-nav-tab ${activeTab === 'org' ? 'hero-nav-tab-active' : ''}`}
              >
                Org Match
              </button>
              <button
                type="button"
                onClick={openPrTab}
                className={`hero-nav-tab ${activeTab === 'pr' ? 'hero-nav-tab-active' : ''}`}
              >
                Maintainer Workspace
              </button>
            </nav>
          </div>

          <div className="hero-grid">
            <div className="hero-copy">
              <h1 className="hero-title">OpenSource Bridge</h1>
              <p className="hero-subtitle">
                See what&apos;s missing before your pull request reaches a maintainer
              </p>

              <form onSubmit={handleLoadRepo} className="inline-form hero-form">
                <label htmlFor="repo-url-input" className="sr-only">
                  Public GitHub repository URL
                </label>
                <input
                  id="repo-url-input"
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="field-input hero-input"
                />
                <button type="submit" disabled={repoLoading} className="hero-primary-btn">
                  {repoLoading ? 'Loading...' : 'Load open issues'}
                </button>
              </form>

              <div className="quick-examples hero-examples">
                <span>Try:</span>
                <button
                  type="button"
                  className="hero-text-link"
                  onClick={handleUseDemoRepo}
                >
                  Demo example
                </button>
                <button
                  type="button"
                  className="hero-text-link"
                  onClick={() => setRepoUrl('https://github.com/expressjs/express')}
                >
                  expressjs/express
                </button>
                <button
                  type="button"
                  className="hero-text-link"
                  onClick={() => setRepoUrl('https://github.com/sindresorhus/got')}
                >
                  sindresorhus/got
                </button>
              </div>

              {repoError && (
                <div className="hero-error error-with-action" role="alert">
                  <span>{repoError}</span>
                  <button
                    type="button"
                    className="hero-text-link"
                    onClick={handleLoadRepo}
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>

            <div className="hero-diagram">
              <BridgeSvg
                trail={activeTrail}
                isSample={isSampleTrail}
                onSelectStep={openPrTab}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Clean white full-width two-column workspace below */}
      <div className="workspace-sheet">
        <div className="workspace-inner">
          <main className="workspace-two-col">
            <div className="workspace-main">
              {activeTab === 'repo' && (
                <>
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

              {activeTab === 'discover' && (
                <DiscoverView onInspectRepo={handleInspectOrgRepo} />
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
                  repoUrl={activeRepoUrl}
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
            </div>

            <div className="workspace-side">
              <ReviewSheet
                items={reviewSheetItems}
                isSample={isSampleTrail}
                onOpenPrCheck={openPrTab}
                onAskGuide={() => {
                  if (showBridgeGuide) {
                    setGuideOpen(true);
                  } else {
                    openPrTab();
                  }
                }}
              />
            </div>
          </main>

          <footer className="site-footer">
            <span>OpenSource Bridge · Better contributors. Happier maintainers.</span>
            <span>Keys stay on the server · Repo text treated as data</span>
          </footer>
        </div>
      </div>

      {showBridgeGuide && (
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
