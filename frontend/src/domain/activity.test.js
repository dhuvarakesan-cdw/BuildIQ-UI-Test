import { expect, test } from '@jest/globals';
import { MINUTE_MS } from '../content/activityRules.js';
import {
  selectActivityRange, selectDailyActivity, selectExerciseStreak, validateManualActivity,
  validateTargets,
} from './activity.js';

/** FEAT-001 / TASK-004 / AC-004: Daily and weekly sums preserve source and sample-only data. */
test('combines sample, manual and guided activity without mixing dates or provenance', () => {
  const date = '2024-02-29';
  const sample = Object.freeze({
    source: 'sample', date, exerciseMs: 3 * MINUTE_MS, steps: 120, activeCalories: 30,
    standHours: 4, heartRateBpm: 62, sleepHours: 7.5,
  });
  const manual = Object.freeze({
    id: 'walk', source: 'manual', date, activityType: 'walk', durationMs: 2 * MINUTE_MS,
    steps: 240, activeCalories: 35,
  });
  const session = Object.freeze({
    id: 'guided', source: 'session', date, workoutId: 'mobility', sessionId: 'session-1',
    durationMs: 90_500,
  });
  const durationOnly = Object.freeze({
    id: 'next-day', source: 'manual', date: '2024-03-01', activityType: 'walk',
    durationMs: 2 * MINUTE_MS,
  });
  const snapshot = Object.freeze({
    sampleRows: Object.freeze([sample]),
    ledger: Object.freeze([manual, session, durationOnly]),
  });

  const day = selectDailyActivity(snapshot, date);
  expect(day).toEqual({
    date, exerciseMs: 390_500, steps: 360, activeCalories: 65,
    standHours: 4, heartRateBpm: 62, sleepHours: 7.5, sample, entries: [manual, session],
  });
  expect(day.sample).toBe(sample);
  expect(day.entries[0]).toBe(manual);
  expect(day.entries[1]).toBe(session);

  const range = selectActivityRange(snapshot, '2024-02-28', '2024-03-01');
  expect(range).toEqual([
    {
      date: '2024-02-28', exerciseMs: 0, steps: 0, activeCalories: 0,
      standHours: null, heartRateBpm: null, sleepHours: null, sample: null, entries: [],
    },
    day,
    {
      date: '2024-03-01', exerciseMs: 120_000, steps: 0, activeCalories: 0,
      standHours: null, heartRateBpm: null, sleepHours: null, sample: null, entries: [durationOnly],
    },
  ]);
});

/** FEAT-001 / TASK-004 / AC-004: Blank optional metrics stay absent; explicit zeros survive. */
test('normalizes a valid manual draft without filling in omitted values', () => {
  const draft = { activityType: 'walk', durationMinutes: ' 5 ', steps: ' ', activeCalories: '' };
  const expected = { activityType: 'walk', durationMs: 5 * MINUTE_MS };
  expect(validateManualActivity(draft)).toEqual({ value: expected });
  expect(validateManualActivity({ ...draft, steps: '0', activeCalories: 0 })).toEqual({
    value: { ...expected, steps: 0, activeCalories: 0 },
  });
});

/** FEAT-001 / TASK-004 / AC-004: Invalid drafts identify fields and produce no partial value. */
test.each([
  ['activity type', { activityType: 'toString' }, 'activityType'],
  ['blank duration', { durationMinutes: '' }, 'durationMinutes'],
  ['zero duration', { durationMinutes: 0 }, 'durationMinutes'],
  ['overflowing duration', { durationMinutes: Number.MAX_SAFE_INTEGER }, 'durationMinutes'],
  ['negative steps', { steps: '-1' }, 'steps'],
  ['fractional calories', { activeCalories: '2.5' }, 'activeCalories'],
  ['non-finite calories', { activeCalories: Infinity }, 'activeCalories'],
].map(([label, override, field]) => ({ label, override, field })))('rejects $label', ({
  override, field,
}) => {
  expect(validateManualActivity({ activityType: 'walk', durationMinutes: 5, ...override })).toEqual({
    fieldErrors: { [field]: expect.any(String) },
  });
});

/** FEAT-001 / TASK-004 / AC-004: Goal edits accept complete positive targets or reject the set. */
test('validates all goal fields before returning replacement targets', () => {
  expect(validateTargets({ move: '90', exercise: '5', stand: '1' })).toEqual({
    value: { move: 90, exercise: 5, stand: 1 },
  });
  expect(validateTargets({ move: '', exercise: 0, stand: -1 })).toEqual({
    fieldErrors: { move: expect.any(String), exercise: expect.any(String), stand: expect.any(String) },
  });
});

/** FEAT-001 / TASK-004 / AC-004: Streaks count dates once and never bridge a zero-exercise day. */
test('counts consecutive local dates across leap day and stops on a gap', () => {
  const snapshot = {
    sampleRows: [
      { date: '2024-02-27', exerciseMs: MINUTE_MS },
      { date: '2024-02-28', exerciseMs: 0, activeCalories: 70 },
      { date: '2024-02-29', exerciseMs: MINUTE_MS },
    ],
    ledger: [
      { date: '2024-02-29', source: 'manual', durationMs: MINUTE_MS },
      { date: '2024-03-01', source: 'session', durationMs: MINUTE_MS },
      { date: '2024-03-04', source: 'manual', durationMs: MINUTE_MS },
    ],
  };

  expect(selectExerciseStreak(snapshot, '2024-03-01')).toBe(2);
  expect(selectExerciseStreak(snapshot, '2024-03-02', { carryYesterday: true })).toBe(2);
  expect(selectExerciseStreak(snapshot, '2024-03-02', { carryYesterday: false })).toBe(0);
  expect(selectExerciseStreak(snapshot, '2024-03-03', { carryYesterday: true })).toBe(0);
});
