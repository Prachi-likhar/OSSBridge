import React from 'react';

export function ReviewSheet({ items = [], isSample = false, onOpenPrCheck, onAskGuide }) {
  return (
    <aside className="review-sheet" aria-labelledby="review-sheet-heading">
      <div className="review-sheet-header">
        <div className="trail-heading-line">
          <h2 id="review-sheet-heading" className="review-sheet-title">
            Review sheet
          </h2>
          {isSample && <span className="tag-sample">Sample</span>}
        </div>
        <p className="review-sheet-sub">
          {isSample
            ? 'Gaps shown from the example trail until you check a real pull request.'
            : 'Each gap found on the pull request, paired with a direct fix.'}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="review-sheet-clear">
          <p className="passed-note">No gaps detected. All baseline checks passed.</p>
        </div>
      ) : (
        <ul className="ruled-list">
          {items.map((item) => (
            <li key={item.id} className="ruled-row review-gap-row">
              <div className="review-gap-top">
                <span className="review-gap-title">{item.title}</span>
                <span className={`check-status ${item.status === 'missing' ? 'status-missing' : 'status-warn'}`}>
                  {item.statusLabel}
                </span>
              </div>
              <p className="review-gap-detail">{item.detail}</p>
              <div className="review-gap-actions">
                <button
                  type="button"
                  onClick={() => (onAskGuide ? onAskGuide(item) : onOpenPrCheck())}
                  className="text-link"
                >
                  How to fix
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="review-sheet-footer">
        <button type="button" onClick={onOpenPrCheck} className="btn-primary review-sheet-btn">
          Check a pull request
        </button>
      </div>
    </aside>
  );
}
