// Extensible registry of contribution pathways.
// Programmes are optional filters — OSSBridge works for any open-source project without a programme.
export const CONTRIBUTION_PATHWAYS = [
  {
    id: 'general',
    name: 'General Open Source',
    description: 'Any public repository accepting community contributions.',
    suggestedLabels: ['good first issue', 'help wanted'],
    searchTopic: '',
  },
  {
    id: 'independent',
    name: 'Independent Projects',
    description: 'Solo or small-team tools, libraries, and utilities seeking contributors.',
    suggestedLabels: ['good first issue', 'bug', 'documentation'],
    searchTopic: '',
  },
  {
    id: 'gsoc',
    name: 'Google Summer of Code',
    description: 'Optional pathway for students exploring mentorship-ready repositories.',
    suggestedLabels: ['good first issue', 'help wanted', 'easy'],
    searchTopic: 'gsoc',
  },
  {
    id: 'outreachy',
    name: 'Outreachy',
    description: 'Optional pathway supporting inclusive open-source internships.',
    suggestedLabels: ['good first issue', 'outreachy', 'documentation'],
    searchTopic: 'outreachy',
  },
  {
    id: 'hacktoberfest',
    name: 'Hacktoberfest',
    description: 'Optional pathway for repositories welcoming seasonal contributions.',
    suggestedLabels: ['hacktoberfest', 'good first issue'],
    searchTopic: 'hacktoberfest',
  },
  {
    id: 'university',
    name: 'University Programmes',
    description: 'Coursework, campus clubs, and student-led open-source initiatives.',
    suggestedLabels: ['good first issue', 'documentation', 'testing'],
    searchTopic: '',
  },
  {
    id: 'org-mentorship',
    name: 'Organisation Mentorship',
    description: 'Community-run mentorship programmes across foundations and non-profits.',
    suggestedLabels: ['good first issue', 'help wanted', 'mentorship'],
    searchTopic: '',
  },
];

export function getPathwayById(id) {
  return CONTRIBUTION_PATHWAYS.find((p) => p.id === id) || CONTRIBUTION_PATHWAYS[0];
}
