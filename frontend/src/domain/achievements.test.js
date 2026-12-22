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
