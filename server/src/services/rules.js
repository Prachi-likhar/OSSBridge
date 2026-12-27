const TEST_FILE_RE = /(?:^|\/)(?:tests?|__tests__|spec)(?:\/|$)|\.(?:test|spec)\.[a-z0-9]+$/i;
const DOC_FILE_RE = /(?:^|\/)(?:docs?|readme|contributing|changelog)(?:\/|\.|$)|\.mdx?$/i;

export function evaluatePrReadiness(pr, linkedIssue = null, customRules = {}) {
  const rules = {
    minDescriptionLength: Number.isFinite(Number(customRules.minDescriptionLength))
      ? Number(customRules.minDescriptionLength)
      : 60,
    requireLinkedIssue: customRules.requireLinkedIssue !== false,
    requireTests: customRules.requireTests !== false,
    requireDocsCheck: customRules.requireDocsCheck !== false,
  };
  const body = (pr.body || '').trim();
  const files = Array.isArray(pr.files) ? pr.files : [];
  const checks = Array.isArray(pr.checks) ? pr.checks : [];
  const reviews = Array.isArray(pr.reviews) ? pr.reviews : [];

  const testFiles = files.filter((f) => TEST_FILE_RE.test(f.filename));
  const docFiles = files.filter((f) => DOC_FILE_RE.test(f.filename));
  const codeFiles = files.filter((f) => !TEST_FILE_RE.test(f.filename) && !DOC_FILE_RE.test(f.filename));

  // 1. Description
  const hasGoodDescription = body.length >= rules.minDescriptionLength;
  const descriptionStatus = hasGoodDescription ? 'pass' : body.length > 0 ? 'warn' : 'missing';
  const descriptionCheck = {
    id: 'description',
    label: 'PR description',
    status: descriptionStatus,
    summary:
      descriptionStatus === 'pass'
        ? `Includes a ${body.length}-character description explaining the change.`
        : descriptionStatus === 'warn'
        ? `Description is short (${body.length} characters).`
        : 'No PR description was provided.',
    howToFix:
      descriptionStatus === 'pass'
        ? null
        : 'Add what changed, why it was needed, and the exact command or manual steps you ran to verify it.',
  };

  // 2. Linked issue
  const hasLinkedIssue = Boolean(pr.linkedIssueNumber);
  const linkedIssueCheck = {
    id: 'linked-issue',
    label: 'Linked issue',
    status: hasLinkedIssue ? 'pass' : rules.requireLinkedIssue ? 'missing' : 'warn',
    summary: hasLinkedIssue
      ? linkedIssue
        ? `Links to #${pr.linkedIssueNumber}: ${linkedIssue.title}`
        : `References #${pr.linkedIssueNumber} in the PR title or body.`
      : rules.requireLinkedIssue
      ? 'No linked issue found (e.g. "Fixes #42").'
      : 'No linked issue found (optional under this repository\'s rules).',
    howToFix: hasLinkedIssue || !rules.requireLinkedIssue
      ? null
      : 'Add "Fixes #<issue-number>" or "Closes #<issue-number>" to the PR description so GitHub links the work.',
  };

  // 3. Tests
  const hasTestFiles = testFiles.length > 0;
  const docsOnlyChange = codeFiles.length === 0 && docFiles.length > 0;
  const testsStatus = hasTestFiles ? 'pass' : docsOnlyChange || !rules.requireTests ? 'pass' : 'missing';
  const testsCheck = {
    id: 'tests',
    label: 'Tests updated',
    status: testsStatus,
    summary: hasTestFiles
      ? `${testFiles.length} test file${testFiles.length === 1 ? '' : 's'} changed (${testFiles.map((f) => f.filename).slice(0, 3).join(', ')}).`
      : docsOnlyChange
      ? 'Documentation-only change; no automated test files expected.'
      : !rules.requireTests
      ? 'Test file check is disabled in this repository\'s rules.'
      : 'No test files were added or updated alongside code changes.',
    howToFix:
      testsStatus === 'pass'
        ? null
        : 'Add or update a test covering the changed behavior, or explain in the PR body how you verified it manually.',
  };

  // 4. Docs
  const docsMentionsBody = /\b(doc|docs|readme|usage|example)\b/i.test(body);
  const docsStatus = docFiles.length > 0 || !rules.requireDocsCheck ? 'pass' : docsMentionsBody ? 'warn' : 'missing';
  const docsCheck = {
    id: 'docs',
    label: 'Docs / notes',
    status: docsStatus,
    summary:
      docFiles.length > 0
        ? `${docFiles.length} documentation file${docFiles.length === 1 ? '' : 's'} updated (${docFiles.map((f) => f.filename).slice(0, 3).join(', ')}).`
        : !rules.requireDocsCheck
        ? 'Docs check is disabled in this repository\'s rules.'
        : docsMentionsBody
        ? 'No doc files changed, though documentation is mentioned in the PR description.'
        : 'No documentation files were changed.',
    howToFix:
      docFiles.length > 0 || !rules.requireDocsCheck
        ? null
        : 'If flags, behavior, or setup steps changed, update README.md or docs/. Otherwise write "Docs: not needed" in the PR body.',
  };

  // 5. CI status
  const failedChecks = checks.filter((c) => ['failure', 'timed_out', 'cancelled', 'action_required'].includes(c.conclusion));
  const pendingChecks = checks.filter((c) => c.status !== 'completed' || c.conclusion === 'pending');
  const passedChecks = checks.filter((c) => c.conclusion === 'success');

  let ciStatus = 'not_checked';
  let ciSummary = 'No CI results exist for this commit yet.';
  let ciFix = 'Run the repository test suite locally and note the result in your PR description, or wait for CI checks after opening the PR.';

  if (failedChecks.length > 0) {
    ciStatus = 'missing';
    ciSummary = `${failedChecks.length} CI check${failedChecks.length === 1 ? '' : 's'} failed (${failedChecks.map((c) => c.name).slice(0, 3).join(', ')}).`;
    ciFix = 'Open the failing check log, reproduce the failure locally, push a fix, and confirm CI turns green.';
  } else if (pendingChecks.length > 0) {
    ciStatus = 'not_checked';
    ciSummary = `${pendingChecks.length} CI check${pendingChecks.length === 1 ? '' : 's'} still running (${passedChecks.length} passed so far).`;
    ciFix = 'Wait for the remaining CI runs to finish before requesting maintainer review.';
  } else if (passedChecks.length > 0) {
    ciStatus = 'pass';
    ciSummary = `${passedChecks.length} CI check${passedChecks.length === 1 ? '' : 's'} passed.`;
    ciFix = null;
  }

  const ciCheck = {
    id: 'ci',
    label: 'CI status',
    status: ciStatus,
    summary: ciSummary,
    howToFix: ciFix,
  };

  const items = [descriptionCheck, linkedIssueCheck, testsCheck, docsCheck, ciCheck];
  const passedCount = items.filter((i) => i.status === 'pass').length;
  const missingItems = items.filter((i) => i.status !== 'pass');

  // Suggested actions for maintainers
  const suggestedActions = [];
  if (failedChecks.length > 0) {
    suggestedActions.push('Ask the contributor to fix the failing CI checks before doing a full code review.');
  }
  if (!hasLinkedIssue) {
    suggestedActions.push('Request the linked issue number to confirm scope and acceptance criteria.');
  }
  if (!hasTestFiles && !docsOnlyChange) {
    suggestedActions.push('Ask for a regression test or explicit manual verification steps.');
  }
  if (descriptionStatus !== 'pass') {
    suggestedActions.push('Ask for a brief summary of what changed and why.');
  }
  if (reviews.length === 0 && failedChecks.length === 0 && passedCount >= 3) {
    suggestedActions.push('Ready for a first human code review pass.');
  }
  if (suggestedActions.length === 0) {
    suggestedActions.push('Check diff scope against the linked issue and leave concrete review feedback.');
  }

  // Contribution trail (honest empty states)
  const issueStep = linkedIssue
    ? {
        id: 'issue',
        title: 'Issue',
        state: 'present',
        detail: `#${linkedIssue.number}: ${linkedIssue.title}`,
        meta: linkedIssue.labels?.length ? linkedIssue.labels.slice(0, 3).join(', ') : 'No labels',
        url: linkedIssue.htmlUrl,
      }
    : pr.linkedIssueNumber
    ? {
        id: 'issue',
        title: 'Issue',
        state: 'partial',
        detail: `Referenced #${pr.linkedIssueNumber}, full issue details not found.`,
        meta: 'Unverified reference',
        url: '',
      }
    : {
        id: 'issue',
        title: 'Issue',
        state: 'empty',
        detail: 'Not linked yet.',
        meta: 'Missing "Fixes #N"',
        url: '',
      };

  const codeStep =
    files.length > 0
      ? {
          id: 'code',
          title: 'Code changes',
          state: 'present',
          detail: `${files.length} file${files.length === 1 ? '' : 's'} changed (+${pr.additions} / -${pr.deletions}).`,
          meta: `${pr.commitsCount || pr.commits?.length || 0} commit${(pr.commitsCount || pr.commits?.length || 0) === 1 ? '' : 's'}`,
          url: pr.htmlUrl,
        }
      : {
          id: 'code',
          title: 'Code changes',
          state: 'empty',
          detail: 'No changed files reported.',
          meta: 'Empty diff',
          url: '',
        };

  const testsStep =
    failedChecks.length > 0
      ? {
          id: 'tests',
          title: 'Tests',
          state: 'failed',
          detail: `${failedChecks.length} failing check${failedChecks.length === 1 ? '' : 's'}${hasTestFiles ? `, ${testFiles.length} test file${testFiles.length === 1 ? '' : 's'} touched` : ''}.`,
          meta: 'Needs fix',
          url: failedChecks[0]?.url || '',
        }
      : hasTestFiles || passedChecks.length > 0
      ? {
          id: 'tests',
          title: 'Tests',
          state: 'present',
          detail: [
            hasTestFiles ? `${testFiles.length} test file${testFiles.length === 1 ? '' : 's'} updated` : 'No test files changed',
            passedChecks.length > 0 ? `${passedChecks.length} CI check${passedChecks.length === 1 ? '' : 's'} passed` : 'No CI runs yet',
          ].join(' · '),
          meta: passedChecks.length > 0 ? 'CI green' : 'Local / unverified CI',
          url: passedChecks[0]?.url || '',
        }
      : {
          id: 'tests',
          title: 'Tests',
          state: 'empty',
          detail: 'No test files changed and no CI runs reported.',
          meta: 'Not recorded',
          url: '',
        };

  const reviewStep =
    reviews.length > 0
      ? {
          id: 'review',
          title: 'Review',
          state: 'present',
          detail: `${reviews.length} review${reviews.length === 1 ? '' : 's'} submitted (latest: ${reviews[reviews.length - 1].state.replaceAll('_', ' ').toLowerCase()}).`,
          meta: `by ${reviews[reviews.length - 1].author}`,
          url: pr.htmlUrl,
        }
      : {
          id: 'review',
          title: 'Review',
          state: 'empty',
          detail: 'No maintainer review submitted yet.',
          meta: 'Waiting for reviewer',
          url: '',
        };

  const evidenceGraph = [
    issueStep,
    {
      id: 'commits',
      title: 'Commits',
      state: (pr.commitsCount || pr.commits?.length || 0) > 0 ? 'present' : 'empty',
      detail: `${pr.commitsCount || pr.commits?.length || 0} commit(s) on ${pr.headBranch || 'branch'}.`,
    },
    codeStep,
    testsStep,
    {
      id: 'pull-request',
      title: 'Pull Request',
      state: pr.number ? 'present' : 'empty',
      detail: `PR #${pr.number} (${pr.state}${pr.draft ? ', draft' : ''}).`,
    },
    reviewStep,
  ];

  return {
    checks: items,
    passedCount,
    totalCount: items.length,
    missingItems,
    suggestedActions,
    rulesApplied: rules,
    fileBreakdown: {
      codeFiles: codeFiles.map((f) => f.filename),
      testFiles: testFiles.map((f) => f.filename),
      docFiles: docFiles.map((f) => f.filename),
    },
    trail: [issueStep, codeStep, testsStep, reviewStep],
    evidenceGraph,
  };
}
