import React from 'react';

const STEP_LABELS = {
  issue: 'Issue',
  code: 'Code',
  tests: 'Tests',
  review: 'Review',
};

const STATE_TEXT = {
  present: 'Complete',
  partial: 'Unverified',
  failed: 'Needs fix',
  empty: 'Gap',
};

export function BridgeSvg({ trail = [], isSample = false, onSelectStep }) {
  const steps = Array.isArray(trail) && trail.length === 4 ? trail : [
    { id: 'issue', title: 'Issue', state: 'present', detail: 'Pick an issue with clear scope.' },
    { id: 'code', title: 'Code', state: 'present', detail: 'Focused change on cited files.' },
    { id: 'tests', title: 'Tests', state: 'partial', detail: 'Run tests and record verification.' },
    { id: 'review', title: 'Review', state: 'empty', detail: 'No maintainer review yet.' },
  ];

  // X positions for 4 piers across a 640px blueprint viewBox
  const piers = [80, 240, 400, 560];
  const deckY = 104;
  const pierBottom = 166;

  return (
    <figure className="bridge-figure" aria-label="Pull request bridge diagram">
      <div className="bridge-figure-top">
        <span className="bridge-figure-title">Bridge status</span>
        {isSample && <span className="bridge-sample-tag">Sample</span>}
      </div>

      <svg
        viewBox="0 0 640 198"
        className="bridge-svg"
        role="img"
        aria-label="Blueprint bridge connecting Issue, Code, Tests, and Review with visible gaps for missing steps"
      >
        {/* Subtle waterline baseline */}
        <line x1="20" y1={pierBottom} x2="620" y2={pierBottom} stroke="#334155" strokeWidth="1.5" />

        {/* Deck spans between consecutive piers */}
        {steps.slice(0, 3).map((step, i) => {
          const next = steps[i + 1];
          const x1 = piers[i] + 18;
          const x2 = piers[i + 1] - 18;
          const midX = (x1 + x2) / 2;

          const isSolid = step.state === 'present' && next.state === 'present';
          const isFailed = step.state === 'failed' || next.state === 'failed';
          const isPartial = !isSolid && !isFailed && (step.state === 'partial' || next.state === 'partial');

          if (isSolid) {
            return (
              <g key={`span-${i}`}>
                <path
                  d={`M ${x1} ${deckY} Q ${midX} ${deckY - 24} ${x2} ${deckY}`}
                  fill="none"
                  stroke="#60A5FA"
                  strokeWidth="2"
                />
                <line x1={x1} y1={deckY} x2={x2} y2={deckY} stroke="#60A5FA" strokeWidth="5" />
                <line x1={x1} y1={deckY - 12} x2={x2} y2={deckY - 12} stroke="#475569" strokeWidth="1.5" />
              </g>
            );
          }

          if (isFailed) {
            return (
              <g key={`span-${i}`}>
                <line x1={x1} y1={deckY} x2={midX - 20} y2={deckY} stroke="#F87171" strokeWidth="4" />
                <line x1={midX + 20} y1={deckY} x2={x2} y2={deckY} stroke="#F87171" strokeWidth="4" />
                <line x1={midX - 16} y1={deckY - 10} x2={midX + 16} y2={deckY + 10} stroke="#F87171" strokeWidth="2" />
                <line x1={midX + 16} y1={deckY - 10} x2={midX - 16} y2={deckY + 10} stroke="#F87171" strokeWidth="2" />
                <text x={midX} y={deckY - 18} textAnchor="middle" fill="#FCA5A5" fontSize="11" fontFamily="Source Sans 3, sans-serif" fontWeight="600">
                  Needs fix
                </text>
              </g>
            );
          }

          if (isPartial) {
            return (
              <g key={`span-${i}`}>
                <line
                  x1={x1}
                  y1={deckY}
                  x2={x2}
                  y2={deckY}
                  stroke="#FBBF24"
                  strokeWidth="3"
                  strokeDasharray="8 6"
                />
                <text x={midX} y={deckY - 14} textAnchor="middle" fill="#FDE68A" fontSize="11" fontFamily="Source Sans 3, sans-serif" fontWeight="600">
                  Unverified
                </text>
              </g>
            );
          }

          return (
            <g key={`span-${i}`}>
              <line
                x1={x1}
                y1={deckY}
                x2={x2}
                y2={deckY}
                stroke="#475569"
                strokeWidth="2"
                strokeDasharray="5 8"
              />
              <rect
                x={midX - 24}
                y={deckY - 22}
                width="48"
                height="18"
                rx="3"
                fill="#0F172A"
                stroke="#FBBF24"
                strokeWidth="1"
              />
              <text
                x={midX}
                y={deckY - 9}
                textAnchor="middle"
                fill="#FDE68A"
                fontSize="11"
                fontFamily="Source Sans 3, sans-serif"
                fontWeight="600"
              >
                Gap
              </text>
            </g>
          );
        })}

        {/* 4 Piers */}
        {steps.map((step, i) => {
          const x = piers[i];
          const isPresent = step.state === 'present';
          const isEmpty = step.state === 'empty';
          const pierFill = isPresent ? '#60A5FA' : isEmpty ? 'transparent' : '#FBBF24';
          const pierStroke = isPresent ? '#60A5FA' : isEmpty ? '#475569' : '#FBBF24';

          return (
            <g
              key={step.id}
              onClick={() => onSelectStep && onSelectStep(step)}
              style={{ cursor: onSelectStep ? 'pointer' : 'default' }}
            >
              <rect
                x={x - 16}
                y={deckY - 6}
                width="32"
                height={pierBottom - (deckY - 6)}
                rx="3"
                fill="#1E293B"
                stroke={pierStroke}
                strokeWidth="2"
                strokeDasharray={isEmpty ? '5 4' : undefined}
              />
              <circle
                cx={x}
                cy={deckY}
                r="13"
                fill={isEmpty ? '#0F172A' : pierFill}
                stroke={pierStroke}
                strokeWidth="2"
                strokeDasharray={isEmpty ? '4 3' : undefined}
              />
              <text
                x={x}
                y={deckY + 4}
                textAnchor="middle"
                fill={isEmpty ? '#F8FAFC' : '#0F172A'}
                fontSize="12"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {i + 1}
              </text>
              <text
                x={x}
                y={pierBottom + 18}
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="13"
                fontFamily="Source Sans 3, sans-serif"
                fontWeight="600"
              >
                {STEP_LABELS[step.id] || step.title}
              </text>
              <text
                x={x}
                y={pierBottom + 32}
                textAnchor="middle"
                fill={isPresent ? '#CBD5E1' : '#FDE68A'}
                fontSize="11"
                fontFamily="Source Sans 3, sans-serif"
              >
                {STATE_TEXT[step.state] || 'Gap'}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
