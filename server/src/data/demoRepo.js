export const DEMO_OWNER = 'demo';
export const DEMO_REPO = 'field-notes-cli';

export const demoRepoData = {
  isDemo: true,
  demoLabel: 'Demo data — offline sample repository for exploring OpenSource Bridge without API keys.',
  repo: {
    owner: DEMO_OWNER,
    name: DEMO_REPO,
    fullName: `${DEMO_OWNER}/${DEMO_REPO}`,
    description: 'A tiny Markdown note indexer for students learning Git and CLI testing.',
    htmlUrl: 'https://github.com/demo/field-notes-cli',
    defaultBranch: 'main',
    language: 'JavaScript',
    stargazersCount: 184,
    openIssuesCount: 6,
    topics: ['cli', 'markdown', 'javascript', 'good-first-issue'],
  },
  fileTree: [
    'README.md',
    'CONTRIBUTING.md',
    'package.json',
    'src/index.js',
    'src/cli/parseArgs.js',
    'src/commands/search.js',
    'src/commands/list.js',
    'src/commands/export.js',
    'src/utils/markdown.js',
    'src/utils/dateFormat.js',
    'src/utils/colors.js',
    'tests/parseArgs.test.js',
    'tests/search.test.js',
    'tests/markdown.test.js',
    'docs/getting-started.md',
    'docs/cli-flags.md',
    '.github/workflows/ci.yml',
  ],
  readmeExcerpt: `# Field Notes CLI

A lightweight command-line tool that indexes Markdown study notes in a local folder.

## Commands
- \`notes list\` — list notes sorted by updated date
- \`notes search <query>\` — case-insensitive search across note headings and bodies
- \`notes export --format json\` — print indexed notes as JSON

## Development
Run \`npm test\` to execute the Node test runner suite (\`node --test\`).
See \`CONTRIBUTING.md\` for branch naming and PR checklist conventions.`,
  contributingExcerpt: `# Contributing to Field Notes CLI

- Create a feature branch from \`main\` (for example, \`fix/empty-search-query\`).
- Keep each pull request focused on a single issue and link it with \`Fixes #<number>\`.
- Run \`npm test\` before opening a pull request and paste the result in the PR description.
- Add or update unit tests inside \`tests/\` whenever you change behavior in \`src/\`.`,
  issues: [
    {
      number: 42,
      title: 'Handle empty query string in `notes search` with a clear exit message',
      body: `When a student runs \`notes search ""\`, the command currently prints every note in the directory instead of explaining that a search term is required.

Expected behavior:
- Detect empty or whitespace-only queries in \`src/commands/search.js\`.
- Print a short message to stderr: \`Please provide a search term.\`
- Exit with status code 1.
- Add a unit test in \`tests/search.test.js\`.`,
      state: 'open',
      htmlUrl: 'https://github.com/demo/field-notes-cli/issues/42',
      labels: ['good first issue', 'bug', 'javascript'],
      commentsCount: 2,
      createdAt: '2026-12-10T09:15:00Z',
      updatedAt: '2026-12-14T11:20:00Z',
      author: 'maya-maintainer',
      comments: [
        {
          author: 'maya-maintainer',
          createdAt: '2026-12-10T09:18:00Z',
          body: 'Good starting point: check how `parseArgs.js` passes positional arguments into `searchCommand`.',
        },
        {
          author: 'ravi-dev',
          createdAt: '2026-12-14T11:20:00Z',
          body: 'Please also keep the existing error wording style used in `src/commands/list.js`.',
        },
      ],
    },
    {
      number: 45,
      title: 'Document `--format json` flag and output schema in CLI flags guide',
      body: `The \`export\` command supports \`--format json\`, but \`docs/cli-flags.md\` only mentions plain text output.

Tasks:
- Add a section for \`--format json\` in \`docs/cli-flags.md\`.
- Include a short example of the JSON output returned by \`src/commands/export.js\`.
- Cross-link the section from \`README.md\`.`,
      state: 'open',
      htmlUrl: 'https://github.com/demo/field-notes-cli/issues/45',
      labels: ['good first issue', 'documentation'],
      commentsCount: 1,
      createdAt: '2026-12-12T14:00:00Z',
      updatedAt: '2026-12-13T08:40:00Z',
      author: 'maya-maintainer',
      comments: [
        {
          author: 'maya-maintainer',
          createdAt: '2026-12-13T08:40:00Z',
          body: 'A concrete example block showing two note objects would make this much clearer for newcomers.',
        },
      ],
    },
    {
      number: 48,
      title: 'Add unit tests for date formatting helper across UTC boundaries',
      body: `\`src/utils/dateFormat.js\` formats ISO timestamps into short readable dates, but there is currently no dedicated test file for it.

Suggested scope:
- Create unit tests verifying valid ISO strings, leap day (2024-02-29), and invalid input handling.
- Do not change the function signature unless a bug is uncovered.`,
      state: 'open',
      htmlUrl: 'https://github.com/demo/field-notes-cli/issues/48',
      labels: ['good first issue', 'testing', 'javascript'],
      commentsCount: 0,
      createdAt: '2026-12-15T16:10:00Z',
      updatedAt: '2026-12-15T16:10:00Z',
      author: 'sam-reviewer',
      comments: [],
    },
    {
      number: 51,
      title: 'Respect NO_COLOR environment variable in terminal output',
      body: `Users running in screen readers or CI logs see raw ANSI escape codes because \`src/utils/colors.js\` always wraps headings in color codes.

When \`process.env.NO_COLOR\` is set to a non-empty value, color helpers should return plain text unchanged.`,
      state: 'open',
      htmlUrl: 'https://github.com/demo/field-notes-cli/issues/51',
      labels: ['enhancement', 'accessibility', 'javascript'],
      commentsCount: 1,
      createdAt: '2026-12-16T10:30:00Z',
      updatedAt: '2026-12-17T07:55:00Z',
      author: 'sam-reviewer',
      comments: [
        {
          author: 'sam-reviewer',
          createdAt: '2026-12-17T07:55:00Z',
          body: 'Follow the no-color.org convention: any non-empty value disables ANSI output.',
        },
        {
          author: 'neha-student',
          createdAt: '2026-12-19T14:10:00Z',
          body: 'Hi, can I work on this? I would like to add the NO_COLOR check and a small test.',
        },
      ],
    },
    {
      number: 54,
      title: 'Ignore nested markdown code fences when extracting note headings',
      body: `\`src/utils/markdown.js\` parses lines starting with \`#\` as headings even when they sit inside triple-backtick code blocks.

Add state tracking for fenced code blocks so shell comments inside \`\`\`bash blocks are not indexed as headings. Add regression cases to \`tests/markdown.test.js\`.`,
      state: 'open',
      htmlUrl: 'https://github.com/demo/field-notes-cli/issues/54',
      labels: ['bug', 'parser', 'javascript'],
      commentsCount: 2,
      createdAt: '2026-12-18T12:00:00Z',
      updatedAt: '2026-12-19T09:12:00Z',
      author: 'maya-maintainer',
      comments: [
        {
          author: 'ravi-dev',
          createdAt: '2026-12-19T09:12:00Z',
          body: 'Remember to handle both triple backticks and triple tildes if easy, or note backticks-only in the PR description.',
        },
      ],
    },
    {
      number: 57,
      title: 'Support `--sort title` flag in `notes list`',
      body: `Students with large folders asked for alphabetical sorting in \`src/commands/list.js\`.
Currently only updated-date sorting exists. Add \`--sort title\` in \`src/cli/parseArgs.js\` and update \`docs/cli-flags.md\`.`,
      state: 'open',
      htmlUrl: 'https://github.com/demo/field-notes-cli/issues/57',
      labels: ['enhancement', 'cli', 'documentation'],
      commentsCount: 0,
      createdAt: '2026-12-20T15:45:00Z',
      updatedAt: '2026-12-20T15:45:00Z',
      author: 'maya-maintainer',
      comments: [],
    },
  ],
  pullRequests: {
    63: {
      number: 63,
      title: 'Reject empty search queries with clear message',
      body: `## Summary
Fixes #42 by checking for empty or whitespace-only queries before scanning Markdown files.

## What changed
- Added input guard in \`src/commands/search.js\` that writes a short stderr message and returns exit code 1.
- Added two unit test cases in \`tests/search.test.js\`.

## Verification
Ran \`npm test\` locally and all 14 tests pass.`,
      state: 'open',
      draft: false,
      htmlUrl: 'https://github.com/demo/field-notes-cli/pull/63',
      author: 'ananya-student',
      baseBranch: 'main',
      headBranch: 'fix/empty-search-query',
      createdAt: '2026-12-21T10:05:00Z',
      updatedAt: '2026-12-22T09:30:00Z',
      additions: 34,
      deletions: 4,
      changedFilesCount: 2,
      commitsCount: 2,
      files: [
        {
          filename: 'src/commands/search.js',
          status: 'modified',
          additions: 11,
          deletions: 3,
          changes: 14,
        },
        {
          filename: 'tests/search.test.js',
          status: 'modified',
          additions: 23,
          deletions: 1,
          changes: 24,
        },
      ],
      commits: [
        { sha: 'a1b2c3d', message: 'Guard empty query in search command', author: 'ananya-student' },
        { sha: 'e4f5g6h', message: 'Add tests for empty and whitespace queries', author: 'ananya-student' },
      ],
      checks: [
        { name: 'node-test (22.x)', status: 'completed', conclusion: 'success', url: '' },
        { name: 'lint', status: 'completed', conclusion: 'success', url: '' },
      ],
      combinedState: 'success',
      reviews: [],
      linkedIssueNumber: 42,
    },
  },
};

export function getDemoIssue(issueNumber) {
  return demoRepoData.issues.find((i) => i.number === Number(issueNumber)) || null;
}

export function getDemoPr(prNumber = 63) {
  return demoRepoData.pullRequests[Number(prNumber)] || demoRepoData.pullRequests[63];
}
