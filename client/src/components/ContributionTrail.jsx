import React from 'react';

const STATE_META = {
  present: {
    label: 'Recorded',
    markerClass: 'trail-marker-present',
    textClass: 'text-passed',
  },
  failed: {
    label: 'Needs fix',
    markerClass: 'trail-marker-failed',
    textClass: 'text-missing',
  },
  partial: {
    label: 'Unverified',
    markerClass: 'trail-marker-partial',
    textClass: 'text-ink',
  },
  empty: {
    label: 'Not recorded',
    markerClass: 'trail-marker-empty',
    textClass: 'text-muted',
  },
};

export function ContributionTrail({ trail = [], isSample = false }) {
  if (!Array.isArray(trail) || trail.length === 0) {
    return (
      <div className="trail-empty">
        <p>Load a pull request to trace its path from issue to review.</p>
      </div>
    );
  }

  return (
    <section aria-label="Contribution trail" className="trail-shell">
      <div className="trail-header">
        <div className="trail-heading-line">
          <h3 className="section-heading">Contribution trail</h3>
          {isSample && <span className="tag-sample">Sample</span>}
        </div>
        <p className="trail-caption">
          {isSample
            ? 'Example path until you check a real pull request in PR readiness.'
            : 'Each step reflects only what is directly present on GitHub. Empty steps stay blank instead of being guessed.'}
        </p>
      </div>

      <ol className="trail-track">
        {trail.map((step, index) => {
          const meta = STATE_META[step.state] || STATE_META.empty;
          const isLast = index === trail.length - 1;
          const nextStep = !isLast ? trail[index + 1] : null;
          const lineSolid = step.state === 'present' && nextStep && nextStep.state !== 'empty';

          return (
            <li key={step.id} className="trail-step">
              <div className="trail-rail-row" aria-hidden="true">
                <span className={`trail-marker ${meta.markerClass}`}>
                  <span className="trail-index">{index + 1}</span>
                </span>
                {!isLast && (
                  <span
                    className={`trail-connector ${lineSolid ? 'trail-connector-solid' : 'trail-connector-dashed'}`}
                  />
                )}
              </div>

              <div className="trail-content">
                <div className="trail-title-row">
                  <span className="trail-step-title">{step.title}</span>
                  <span className={`trail-state-text ${meta.textClass}`}>{meta.label}</span>
                </div>
                <p className="trail-detail">{step.detail}</p>
                <div className="trail-meta-row">
                  <span className="trail-meta">{step.meta}</span>
                  {step.url ? (
                    <a
                      href={step.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-link trail-ext-link"
                    >
                      Open on GitHub
                    </a>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
