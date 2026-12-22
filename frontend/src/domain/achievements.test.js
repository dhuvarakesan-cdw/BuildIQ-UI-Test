import { expect, test } from '@jest/globals';
import { MINUTE_MS } from '../content/activityRules.js';
import { badgeCatalog } from '../content/badges.js';
import { evaluateBadgeUnlocks, selectNextBadge } from './achievements.js';

/** FEAT-005 / TASK-001 / AC-001: Ignores sample metrics even when they exceed user thresholds. */
test('measures only eligible user ledger facts', () => {
  const sample = { source: 'sample', exerciseMs: 60 * MINUTE_MS, steps: 8_000 };
  const snapshot = {
    sampleRows: [sample],
    ledger: [
      { ...sample, durationMs: sample.exerciseMs },
      { source: 'session', durationMs: 0 },
      { source: 'manual', durationMs: 5 * MINUTE_MS },
    ],
    earnedBadgeIds: [],
  };

  expect(evaluateBadgeUnlocks(snapshot)).toEqual([]);
  expect(selectNextBadge(snapshot)).toMatchObject({
    badge: { id: 'active-twenty' }, value: 5 * MINUTE_MS,
    threshold: 20 * MINUTE_MS, unit: 'milliseconds', ratio: 0.25,
  });
});

/** FEAT-005 / TASK-001 / AC-001: Selects by configured order and returns no target when done. */
test('skips sample and earned badges when choosing the next target', () => {
  const definitions = [...badgeCatalog].reverse();
  const snapshot = { ledger: [], earnedBadgeIds: ['active-twenty'] };

  expect(selectNextBadge(snapshot, definitions)).toMatchObject({
    badge: { id: 'guided-debut' }, value: 0, threshold: 1, unit: 'sessions', ratio: 0,
  });
  expect(selectNextBadge({
    ...snapshot,
    earnedBadgeIds: ['active-twenty', 'guided-debut', 'step-builder'],
  }, definitions)).toBeNull();
});

const rules = [
  { id: 'exercise-goal', rule: { metric: 'exerciseMs', threshold: 100, order: 1 } },
  { id: 'guided-goal', rule: { metric: 'guidedSessions', threshold: 1, order: 2 } },
  { id: 'manual-goal', rule: { metric: 'manualSteps', threshold: 10, order: 3 } },
];

/** FEAT-005 / TASK-003 / AC-003: Sample-only history never fills real progress. */
test.each([100, 200])('ignores sample-only history with %i ms of exercise', (exerciseMs) => {
  const snapshot = {
    sampleRows: [{ source: 'sample', exerciseMs, steps: 20 }],
    ledger: [],
    earnedBadgeIds: [],
  };

  expect(evaluateBadgeUnlocks(snapshot, rules)).toEqual([]);
  expect(selectNextBadge(snapshot, rules)).toMatchObject({ value: 0, threshold: 100, ratio: 0 });
});

/** FEAT-005 / TASK-003 / AC-003: Only positive-duration manual and guided facts count. */
test('measures manual and guided facts against their own rules and the shared exercise rule', () => {
  const snapshot = {
    ledger: [
      { source: 'manual', durationMs: 0, steps: 100 },
      { source: 'session', durationMs: 0 },
    ],
    earnedBadgeIds: [],
  };
  const manual = { source: 'manual', durationMs: 60, steps: 10 };
  const guided = { source: 'session', durationMs: 40 };
  const manualOnly = { ...snapshot, ledger: [...snapshot.ledger, manual] };
  const guidedOnly = { ...snapshot, ledger: [...snapshot.ledger, guided] };

  expect(evaluateBadgeUnlocks(snapshot, rules)).toEqual([]);
  expect(selectNextBadge(snapshot, rules)).toMatchObject({ value: 0 });
  expect(evaluateBadgeUnlocks(manualOnly, rules)).toEqual(['manual-goal']);
  expect(selectNextBadge(manualOnly, rules)).toMatchObject({ value: 60 });
  expect(evaluateBadgeUnlocks(guidedOnly, rules)).toEqual(['guided-goal']);
  expect(selectNextBadge(guidedOnly, rules)).toMatchObject({ value: 40 });
});

/** FEAT-005 / TASK-003 / AC-003: Crossing the threshold awards once and leaves no target. */
test('does not re-award badges after the exact crossing is recorded', () => {
  const below = {
    ledger: [
      { source: 'manual', durationMs: 60, steps: 10 },
      { source: 'session', durationMs: 39 },
    ],
    earnedBadgeIds: ['guided-goal', 'manual-goal'],
  };
  const crossing = { ...below, ledger: [...below.ledger, { source: 'manual', durationMs: 1 }] };

  expect(selectNextBadge(below, rules)).toMatchObject({ value: 99, threshold: 100 });
  expect(evaluateBadgeUnlocks(below, rules)).toEqual([]);
  const unlocked = evaluateBadgeUnlocks(crossing, rules);
  expect(unlocked).toEqual(['exercise-goal']);

  const completed = { ...crossing, earnedBadgeIds: [...below.earnedBadgeIds, ...unlocked] };
  expect(evaluateBadgeUnlocks(completed, rules)).toEqual([]);
  expect(selectNextBadge(completed, rules)).toBeNull();
});
