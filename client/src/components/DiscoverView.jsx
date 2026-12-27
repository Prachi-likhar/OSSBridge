import React, { useEffect, useState } from 'react';
import { discoverRepositories, fetchPathways } from '../api/client.js';

const FALLBACK_PATHWAYS = [
  { id: 'general', name: 'General Open Source' },
  { id: 'independent', name: 'Independent Projects' },
  { id: 'gsoc', name: 'Google Summer of Code' },
  { id: 'outreachy', name: 'Outreachy' },
  { id: 'hacktoberfest', name: 'Hacktoberfest' },
  { id: 'university', name: 'University Programmes' },
  { id: 'org-mentorship', name: 'Organisation Mentorship' },
];

export function DiscoverView({ onInspectRepo }) {
  const [pathways, setPathways] = useState(FALLBACK_PATHWAYS);
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('beginner');
  const [pathway, setPathway] = useState('general');
  const [activeOnly, setActiveOnly] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchPathways()
      .then((res) => {
        if (!cancelled && Array.isArray(res?.pathways) && res.pathways.length > 0) {
          setPathways(res.pathways);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSearch(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await discoverRepositories({
        query,
        language,
        topic,
        difficulty,
        pathway,
        activeOnly,
      });
      setResult(data);
    } catch (err) {
      setError(err.message || 'Could not search GitHub repositories.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="pr-view">
      <section className="pr-input-band" aria-labelledby="discover-heading">
        <h2 id="discover-heading" className="page-section-title">Discover Projects</h2>
        <p className="section-sub">
          Explore public GitHub repositories across any language, topic, or difficulty. Contribution pathways are optional — you can contribute to any open-source project directly.
        </p>

        <form onSubmit={handleSearch} className="org-match-form">
          <div className="org-field-row">
            <div className="org-field">
              <label htmlFor="discover-query" className="field-label">Search name or keyword</label>
              <input
                id="discover-query"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="cli, markdown, web framework, testing"
                className="field-input field-input-full"
              />
            </div>

            <div className="org-field">
              <label htmlFor="discover-language" className="field-label">Language</label>
              <input
                id="discover-language"
                type="text"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="JavaScript, Python, Go, Rust"
                className="field-input field-input-full"
              />
            </div>
          </div>

          <div className="org-field-row">
            <div className="org-field">
              <label htmlFor="discover-topic" className="field-label">Topic</label>
              <input
                id="discover-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="documentation, accessibility, devtools"
                className="field-input field-input-full"
              />
            </div>

            <div className="org-field">
              <label htmlFor="discover-pathway" className="field-label">Contribution pathway (optional)</label>
              <select
                id="discover-pathway"
                value={pathway}
                onChange={(e) => setPathway(e.target.value)}
                className="field-input field-input-full"
              >
                {pathways.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="org-field-row">
            <div className="org-field">
              <label htmlFor="discover-difficulty" className="field-label">Issue difficulty</label>
              <select
                id="discover-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="field-input field-input-full"
              >
                <option value="beginner">Beginner (has good first issue)</option>
                <option value="intermediate">Intermediate (has help wanted)</option>
                <option value="any">Any open issues</option>
              </select>
            </div>

            <div className="org-field" style={{ justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.94rem' }}>
                <input
                  type="checkbox"
                  checked={activeOnly}
                  onChange={(e) => setActiveOnly(e.target.checked)}
                />
                Active maintainers only (pushed within 90 days)
              </label>
            </div>
          </div>

          <div className="org-actions-row">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Searching GitHub...' : 'Search repositories'}
            </button>
          </div>
        </form>

        {error && (
          <div className="error-note error-with-action" role="alert">
            <span>{error}</span>
            <button type="button" className="text-link" onClick={handleSearch}>
              Retry
            </button>
          </div>
        )}
      </section>

      {loading && (
        <div className="status-panel" role="status" aria-live="polite">
          <p className="status-title">Searching public GitHub repositories...</p>
          <p className="subtle-note">Results are fetched live from the GitHub API and cached for 30 minutes.</p>
        </div>
      )}

      {!loading && result && (
        <section className="single-column-flow" aria-label="Discovered repositories">
          <div className="section-row-header">
            <h3 className="section-heading">
              Repositories ({result.repositories.length} shown of {result.totalCount.toLocaleString()} matches)
            </h3>
            <span className="tag-neutral">
              {result.cached ? `Cached (${result.cacheSource})` : 'Live from GitHub'}
            </span>
          </div>

          {result.repositories.length === 0 ? (
            <div className="empty-state">
              <p>No matching public repositories found. Try broadening the topic, language, or pathway filter.</p>
            </div>
          ) : (
            <ul className="ruled-list">
              {result.repositories.map((repo) => (
                <li key={repo.fullName} className="ruled-row org-row">
                  <div className="org-row-head">
                    <div>
                      <h4 className="org-name">
                        <a href={repo.htmlUrl} target="_blank" rel="noreferrer" className="text-link org-link">
                          {repo.fullName}
                        </a>
                      </h4>
                      {repo.description && <p className="org-desc">{repo.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectRepo(repo.htmlUrl)}
                      className="btn-secondary"
                    >
                      Find contributions
                    </button>
                  </div>
                  <div className="row-footer">
                    <div className="label-list">
                      <span className="issue-label">{repo.language}</span>
                      {(repo.topics || []).slice(0, 4).map((t) => (
                        <span key={t} className="issue-label">{t}</span>
                      ))}
                    </div>
                    <span className="subtle-note">
                      {repo.openIssuesCount} open issues · {repo.stargazersCount.toLocaleString()} stars
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!loading && !result && !error && (
        <div className="empty-state">
          <p>Choose optional filters above and click <strong>Search repositories</strong> to explore active open-source projects across GitHub.</p>
        </div>
      )}
    </div>
  );
}
