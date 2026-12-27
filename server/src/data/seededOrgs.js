// Seeded list of 15 well-known public GitHub organisations and one starter repository each.
// Stats, languages, topics, and open beginner issues are fetched live from the GitHub API.
// No stats or GSoC participation claims are hardcoded here.
export const SEEDED_ORGS = [
  { login: 'expressjs', starterRepo: 'express' },
  { login: 'pallets', starterRepo: 'flask' },
  { login: 'django', starterRepo: 'django' },
  { login: 'scikit-learn', starterRepo: 'scikit-learn' },
  { login: 'freeCodeCamp', starterRepo: 'freeCodeCamp' },
  { login: 'processing', starterRepo: 'p5.js' },
  { login: 'oppia', starterRepo: 'oppia' },
  { login: 'zulip', starterRepo: 'zulip' },
  { login: 'nodejs', starterRepo: 'node' },
  { login: 'mdn', starterRepo: 'content' },
  { login: 'excalidraw', starterRepo: 'excalidraw' },
  { login: 'sympy', starterRepo: 'sympy' },
  { login: 'numpy', starterRepo: 'numpy' },
  { login: 'matplotlib', starterRepo: 'matplotlib' },
  { login: 'pytest-dev', starterRepo: 'pytest' },
];
