import React from 'react';

export function MarginNote({ title = 'Reviewer note', children }) {
  return (
    <aside className="margin-note" aria-label={title}>
      <p className="margin-note-title">{title}</p>
      <div className="margin-note-body">{children}</div>
    </aside>
  );
}
