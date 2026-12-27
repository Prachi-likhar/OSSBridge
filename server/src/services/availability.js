import { demoRepoData } from '../data/demoRepo.js';
import { githubRequest } from './github.js';
import { sanitizeText } from './validators.js';

const CLAIM_RE =
  /\b(?:can i (?:work on|take|pick up|fix)|i(?:'m| am|'ll| will) (?:work|working|take|taking|fix|fixing|open a pr|submit a pr)|please assign|assign (?:this|it) to me|working on (?:this|it)|i(?:'d| would) like to (?:work on|take)|claim(?:ing)? this)\b/i;

function buildDraftComment(issueNumber, issueTitle) {
  return `Hi! I'd love to help with issue #${issueNumber} ("${issueTitle}"). Is it still available for a new contributor to work on? If someone is already on it, no worries at all.`;
}

function findClaimComments(comments = []) {
  const hits = [];
  for (const c of comments) {
    const body = typeof c.body === 'string' ? c.body : '';
    if (CLAIM_RE.test(body)) {
      hits.push({
        author: c.author || c.user?.login || 'unknown',
        createdAt: c.createdAt || c.created_at || null,
        excerpt: sanitizeText(body, 220),
        url: c.html_url || c.url || '',
      });
    }
  }
  return hits.slice(-4).reverse();
}

export async function checkLiveIssueAvailability(owner, repo, issueNumber) {
  const [issueJson, rawComments, rawTimeline] = await Promise.all([
    githubRequest(`/repos/${owner}/${repo}/issues/${issueNumber}`),
    githubRequest(`/repos/${owner}/${repo}/issues/${issueNumber}/comments?per_page=30`, {
      allow404: true,
      allow409: true,
    }),
    githubRequest(`/repos/${owner}/${repo}/issues/${issueNumber}/timeline?per_page=100`, {
      allow404: true,
      allow409: true,
    }),
  ]);

  if (issueJson.pull_request) {
    const err = new Error(`#${issueNumber} is a pull request, not an issue.`);
    err.status = 400;
    throw err;
  }

  const assignees = Array.isArray(issueJson.assignees)
    ? issueJson.assignees.map((a) => ({
        login: a.login,
        url: a.html_url || `https://github.com/${a.login}`,
      }))
    : [];

  const linkedOpenPrs = [];
  const seenPrs = new Set();
  const timelineAvailable = Array.isArray(rawTimeline);

  if (timelineAvailable) {
    for (const event of rawTimeline) {
      if (event?.event !== 'cross-referenced') continue;
      const sourceIssue = event?.source?.issue;
      if (!sourceIssue?.pull_request) continue;
      if (sourceIssue.state !== 'open') continue;
      if (seenPrs.has(sourceIssue.number)) continue;
      seenPrs.add(sourceIssue.number);
      linkedOpenPrs.push({
        number: sourceIssue.number,
        title: sanitizeText(sourceIssue.title || '', 200),
        author: sourceIssue.user?.login || 'unknown',
        draft: Boolean(sourceIssue.draft),
        url: sourceIssue.html_url || '',
      });
    }
  }

  const claimComments = findClaimComments(Array.isArray(rawComments) ? rawComments : []);

  let status = 'Looks free';
  let statusKey = 'free';
  let reason = 'No assignees, no linked open pull requests, and no recent claiming comments were found.';

  if (assignees.length > 0) {
    status = 'Taken';
    statusKey = 'taken';
    reason = `Assigned to ${assignees.map((a) => `@${a.login}`).join(', ')}.`;
  } else if (linkedOpenPrs.length > 0) {
    status = 'Taken';
    statusKey = 'taken';
    reason = `${linkedOpenPrs.length} open pull request${linkedOpenPrs.length === 1 ? '' : 's'} already reference${linkedOpenPrs.length === 1 ? 's' : ''} this issue.`;
  } else if (claimComments.length > 0) {
    status = 'Possibly taken';
    statusKey = 'possibly_taken';
    reason = `${claimComments.length} recent comment${claimComments.length === 1 ? '' : 's'} suggest someone asked to work on this issue, though no assignee or open PR is linked.`;
  } else if (!timelineAvailable) {
    status = 'Possibly taken';
    statusKey = 'possibly_taken';
    reason = 'No assignees or claiming comments found, but the linked PR timeline could not be checked right now.';
  }

  const showDraft = statusKey === 'possibly_taken';

  return {
    isDemo: false,
    issueNumber,
    status,
    statusKey,
    reason,
    checkedAt: new Date().toISOString(),
    evidence: {
      assignees,
      linkedOpenPrs,
      claimComments,
      timelineChecked: timelineAvailable,
      totalCommentsScanned: Array.isArray(rawComments) ? rawComments.length : 0,
    },
    draftComment: showDraft ? buildDraftComment(issueNumber, issueJson.title || '') : null,
  };
}

export function getDemoIssueAvailability(issueNumber) {
  const issue = demoRepoData.issues.find((i) => i.number === Number(issueNumber));
  if (!issue) return null;

  const linkedOpenPrs = Object.values(demoRepoData.pullRequests || {})
    .filter((pr) => pr.state === 'open' && Number(pr.linkedIssueNumber) === issue.number)
    .map((pr) => ({
      number: pr.number,
      title: pr.title,
      author: pr.author,
      draft: Boolean(pr.draft),
      url: pr.htmlUrl,
    }));

  const claimComments = findClaimComments(issue.comments || []);
  const assignees = [];

  let status = 'Looks free';
  let statusKey = 'free';
  let reason = 'No assignees, no linked open pull requests, and no recent claiming comments in the demo sample.';

  if (linkedOpenPrs.length > 0) {
    status = 'Taken';
    statusKey = 'taken';
    reason = `${linkedOpenPrs.length} open pull request already references this demo issue.`;
  } else if (claimComments.length > 0) {
    status = 'Possibly taken';
    statusKey = 'possibly_taken';
    reason = `${claimComments.length} recent comment suggests someone asked to take this issue, with no assignee or linked PR yet.`;
  }

  return {
    isDemo: true,
    demoLabel: 'Demo example — simulated availability check from offline sample data.',
    issueNumber: issue.number,
    status,
    statusKey,
    reason,
    checkedAt: new Date().toISOString(),
    evidence: {
      assignees,
      linkedOpenPrs,
      claimComments,
      timelineChecked: true,
      totalCommentsScanned: (issue.comments || []).length,
    },
    draftComment: statusKey === 'possibly_taken' ? buildDraftComment(issue.number, issue.title) : null,
  };
}
