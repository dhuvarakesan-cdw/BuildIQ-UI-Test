import { expect, test } from '@jest/globals';
import { MINUTE_MS } from '../content/activityRules.js';
import { createAppStore } from '../store/appStore.js';
import { seedSnapshot } from '../store/snapshot.js';
import { selectProgress } from './progress.js';

/** FEAT-004 / TASK-001 / AC-001: Periods use inclusive local dates and leave calendar and bests independent. */
test('selects trailing windows without moving anchored activity or filling in missing records', () => {
  const today = '2024-03-10';
  const snapshot = {
    sampleRows: [{ date: '2024-02-10', exerciseMs: MINUTE_MS, steps: 20, activeCalories: 3 }],
    ledger: [{ date: '2024-02-29', source: 'session', durationMs: 90_000 }],
  };
  const week = selectProgress(snapshot, today, 'week');
  const month = selectProgress(snapshot, today, 'month');

  expect(Object.keys(week.series)).toEqual([
    '2024-03-04', '2024-03-05', '2024-03-06', '2024-03-07', '2024-03-08', '2024-03-09', today,
  ]);
  expect(Object.keys(month.series)).toHaveLength(30);
  expect(Object.keys(month.series)[0]).toBe('2024-02-10');
  expect(Object.keys(month.series).at(-1)).toBe(today);
  expect(month.series['2024-02-10']).toEqual({ steps: 20, exerciseMinutes: 1, activeCalories: 3 });
  expect(month.series['2024-02-29']).toEqual({ steps: null, exerciseMinutes: 1.5, activeCalories: null });
  expect(month.series['2024-03-01']).toEqual({ steps: null, exerciseMinutes: null, activeCalories: null });
  expect(week.calendar).toEqual(month.calendar);
  expect(Object.keys(week.calendar)).toHaveLength(28);
  expect(Object.keys(week.calendar)[0]).toBe('2024-02-12');
  expect(week.calendar['2024-02-29']).toBe(1.5);
  expect(week.calendar['2024-03-01']).toBeNull();
  expect(week.bests).toEqual({ steps: 20, exerciseMinutes: 1.5, activeCalories: 3 });
  expect(month.bests).toEqual(week.bests);
});

/** FEAT-004 / TASK-001 / AC-001: A published log updates its date and only raises exceeded bests. */
test('derives fresh daily totals and all-time bests from the shared store after a log', () => {
  const today = '2024-03-10';
  const now = () => new Date(2024, 2, 10, 12);
  const seed = seedSnapshot(now());
  const sample = { ...seed.sampleRows[0], date: today, exerciseMs: 2 * MINUTE_MS,
    steps: 5, activeCalories: 1 };
  const oldDay = { ...sample, date: '2023-01-01', exerciseMs: 6 * MINUTE_MS,
    steps: 200, activeCalories: 10 };
  const storage = {
    getItem: () => JSON.stringify({ ...seed, sampleRows: [sample, oldDay] }),
    setItem: () => {},
  };
  const store = createAppStore({ now, getStorage: () => storage });
  const derive = () => selectProgress(store.getState().snapshot, today);
  const before = derive();
  const updates = [];
  store.subscribe(() => updates.push(derive()));

  expect(store.dispatch({
    type: 'append-manual-activity',
    activity: { activityType: 'walk', durationMinutes: 5, steps: 15, activeCalories: 9 },
  }).ok).toBe(true);

  expect(before.bests).toEqual({ steps: 200, exerciseMinutes: 6, activeCalories: 10 });
  expect(updates).toEqual([{
    series: { ...before.series, [today]: { steps: 20, exerciseMinutes: 7, activeCalories: 10 } },
    calendar: { ...before.calendar, [today]: 7 },
    bests: { steps: 200, exerciseMinutes: 7, activeCalories: 10 },
  }]);
  expect(store.getState().snapshot.sampleRows).toEqual([sample, oldDay]);
});

/** FEAT-004 / TASK-001 / AC-001: Unlogged metrics cannot become bests, unlike explicitly recorded zeros. */
test('preserves recorded zero without promoting omitted metrics or empty dates to bests', () => {
  const today = '2024-03-10';
  const empty = { sampleRows: [], ledger: [] };
  expect(selectProgress(empty, today).bests).toEqual({
    steps: null, exerciseMinutes: null, activeCalories: null,
  });

  const snapshot = { ...empty, ledger: [{ date: today, durationMs: MINUTE_MS, steps: 0 }] };
  const { series, bests } = selectProgress(snapshot, today);
  expect(series[today]).toEqual({ steps: 0, exerciseMinutes: 1, activeCalories: null });
  expect(bests).toEqual(series[today]);
});

/** FEAT-004 / TASK-003 / AC-003: Empty week and month series cross New Year without moving the calendar. */
test('keeps empty local dates and missing values across the year boundary', () => {
  const today = '2025-01-02';
  const snapshot = { sampleRows: [], ledger: [] };
  const week = selectProgress(snapshot, today, 'week');
  const month = selectProgress(snapshot, today, 'month');
  const noRecord = { steps: null, exerciseMinutes: null, activeCalories: null };
  const weekDates = [
    '2024-12-27', '2024-12-28', '2024-12-29', '2024-12-30', '2024-12-31', '2025-01-01', today,
  ];

  expect(Object.keys(week.series)).toEqual(weekDates);
  const monthDates = Object.keys(month.series);
  expect(monthDates).toHaveLength(30);
  expect(monthDates[0]).toBe('2024-12-04');
  expect(monthDates.slice(-7)).toEqual(weekDates);
  expect(Object.values(week.series)).toEqual(Array(7).fill(noRecord));
  expect(Object.values(month.series)).toEqual(Array(30).fill(noRecord));
  expect(Object.keys(week.calendar)).toEqual(monthDates.slice(2));
  expect(Object.values(week.calendar)).toEqual(Array(28).fill(null));
  expect(month.calendar).toEqual(week.calendar);
  expect(week.bests).toEqual(noRecord);
  expect(month.bests).toEqual(noRecord);
});
