import { MINUTE_MS } from './activityRules.js';

function defineBadge({ rule, ...badge }) {
  return Object.freeze({ ...badge, rule: rule ? Object.freeze(rule) : null });
}

export const badgeCatalog = Object.freeze([
  {
    id: 'sample-movement-milestone',
    title: 'Movement Milestone',
    details: 'A sample badge showing how a movement milestone looks when earned.',
    art: 'trophy',
    sample: true,
  },
  {
    id: 'active-twenty',
    title: 'Active Twenty',
    details: 'Record 20 minutes of exercise through manual logs or guided sessions.',
    art: 'timer',
    sample: false,
    rule: { metric: 'exerciseMs', threshold: 20 * MINUTE_MS, order: 10, unit: 'milliseconds' },
  },
  {
    id: 'guided-debut',
    title: 'Guided Debut',
    details: 'Record active time in your first guided session.',
    art: 'bolt',
    sample: false,
    rule: { metric: 'guidedSessions', threshold: 1, order: 20, unit: 'sessions' },
  },
  {
    id: 'step-builder',
    title: 'Step Builder',
    details: 'Record a total of 2,500 steps through manual activity logs.',
    art: 'steps',
    sample: false,
    rule: { metric: 'manualSteps', threshold: 2_500, order: 30, unit: 'steps' },
  },
].map(defineBadge));
