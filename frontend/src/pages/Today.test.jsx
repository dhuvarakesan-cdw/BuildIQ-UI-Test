import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../App.jsx';
import { MINUTE_MS } from '../content/activityRules.js';
import { selectSuggestedWorkout } from '../content/workouts.js';
import { selectActivityRange, selectDailyActivity, selectExerciseStreak } from '../domain/activity.js';
import { date, formatActivityNumber } from '../formats.js';
import { createAppStore } from '../store/appStore.js';
import { addLocalDays, localDateKey } from '../store/localDate.js';
import { seedSnapshot } from '../store/snapshot.js';

let container;
let root;
let dialogShim;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '#/today');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  dialogShim = typeof HTMLDialogElement.prototype.showModal !== 'function';
  if (dialogShim) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
    HTMLDialogElement.prototype.close = function close() { this.open = false; };
  }
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  if (dialogShim) {
    delete HTMLDialogElement.prototype.showModal;
    delete HTMLDialogElement.prototype.close;
  }
  window.history.replaceState(null, '', '/');
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function renderToday({ empty = false } = {}) {
  const now = new Date();
  const today = localDateKey(now);
  const seed = seedSnapshot(now);
  let saved = JSON.stringify(empty ? { ...seed, sampleRows: [] } : seed);
  const store = createAppStore({
    now: () => now,
    getStorage: () => ({ getItem: () => saved, setItem: (_, value) => { saved = value; } }),
  });
  await act(() => root.render(<StrictMode><App store={store} /></StrictMode>));
  return { store, today };
}

function button(label, scope = container) {
  return Array.from(scope.querySelectorAll('button'))
    .find((element) => element.textContent.trim() === label);
}

function metric(label) {
  const card = Array.from(container.querySelectorAll('.metric-card'))
    .find((element) => element.querySelector('h3').textContent === label);
  return card.querySelector('.metric-number').textContent;
}

function ringValues() {
  return Array.from(container.querySelectorAll('.legend dd'), (element) => element.textContent);
}

async function click(element) {
  await act(() => element.click());
}

/** FEAT-001 / TASK-002 / AC-002: Today renders selector totals and keyboard-readable points. */
test('uses selector totals for the daily dashboard and all seven weekly points', async () => {
  const { store, today } = await renderToday();
  const { snapshot } = store.getState();
  const day = selectDailyActivity(snapshot, today);
  const number = formatActivityNumber;
  expect(ringValues()).toEqual([
    `${number(day.activeCalories)} / ${number(snapshot.targets.move)} kcal`,
    `${number(day.exerciseMs / MINUTE_MS)} / ${number(snapshot.targets.exercise)} min`,
    `${number(day.standHours)} / ${number(snapshot.targets.stand)} hr`,
  ]);
  expect(metric('Steps')).toBe(number(day.steps));
  expect(metric('Active calories')).toBe(`${number(day.activeCalories)} kcal`);
  expect(metric('Heart rate')).toBe(`${number(day.heartRateBpm)} bpm`);
  expect(metric('Sleep')).toBe(`${number(day.sleepHours)} hr`);
  const streak = selectExerciseStreak(snapshot, today);
  expect(container.querySelector('.streak h2').textContent).toBe(`${streak}-day exercise streak`);

  const week = selectActivityRange(snapshot, addLocalDays(today, -6), today);
  const points = Array.from(container.querySelectorAll('.chart-hit'));
  expect(points.map((point) => point.getAttribute('aria-label'))).toEqual(week.map((entry) => (
    `${date(entry.date)} · ${number(entry.activeCalories)} kcal`
  )));
  const lastPoint = points.at(-1);
  const firstPoint = points[0];
  await act(() => lastPoint.focus());
  expect(container.querySelector('.tooltip').textContent).toBe(lastPoint.getAttribute('aria-label'));
  await act(() => firstPoint.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
  expect(container.querySelector('.tooltip').textContent).toBe(firstPoint.getAttribute('aria-label'));
  await act(() => firstPoint.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));
  expect(container.querySelector('.tooltip').textContent).toBe(lastPoint.getAttribute('aria-label'));
  expect(container.querySelector('a.btn[href="#/progress"]').textContent).toBe('View progress');
});

/** FEAT-001 / TASK-002 / AC-002: Shared details show the same workout as the suggestion. */
test('opens and closes shared details for the workout shown on Today', async () => {
  await renderToday();
  const suggestion = selectSuggestedWorkout();
  expect(container.querySelector('.feature h2').textContent).toBe(suggestion.name);
  const trigger = button('View workout');
  await click(trigger);
  const dialog = container.querySelector('dialog[open]');
  expect(dialog.querySelector('h2').textContent).toBe('Workout Details');
  expect(dialog.querySelector('h3').textContent).toBe(suggestion.name);
  expect(dialog.querySelector('.dialog-body').textContent).toBe(suggestion.description);
  await click(button('Close', dialog));
  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

/** FEAT-001 / TASK-002 / AC-002: Saves update Today and unavailable metrics are distinct from zero. */
test('shows an empty week, then reflects validated activity and goal changes immediately', async () => {
  const { store, today } = await renderToday({ empty: true });
  expect(container.querySelector('.chart-card').textContent).toContain('No activity recorded.');
  expect(metric('Steps')).toBe('0');
  expect(metric('Heart rate')).toBe('Unavailable');
  expect(metric('Sleep')).toBe('Unavailable');
  expect(ringValues()[2]).toMatch(/^Unavailable \/ /);

  await click(button('Log activity'));
  const activity = container.querySelector('dialog[open]');
  const duration = activity.querySelector('[name="durationMinutes"]');
  await click(button('Save activity', activity));
  expect(duration.getAttribute('aria-invalid')).toBe('true');
  expect(store.getState().snapshot.ledger).toHaveLength(0);
  activity.querySelector('[name="activityType"]').value = 'walk';
  duration.value = '9';
  activity.querySelector('[name="activeCalories"]').value = '42';
  await click(button('Save activity', activity));
  expect(container.querySelector('dialog')).toBeNull();
  expect(metric('Steps')).toBe('0');
  expect(metric('Active calories')).toBe('42 kcal');
  expect(container.querySelector('.streak h2').textContent).toBe('1-day exercise streak');
  const lastPoint = Array.from(container.querySelectorAll('.chart-hit')).at(-1);
  expect(lastPoint.getAttribute('aria-label')).toBe(`${date(today)} · 42 kcal`);
  expect(container.querySelector('.chart-card').textContent).not.toContain('No activity recorded.');

  const { ledger } = store.getState().snapshot;
  await click(button('Edit daily goals'));
  const goals = container.querySelector('dialog[open]');
  goals.querySelector('[name="move"]').value = '40';
  await click(button('Save goals', goals));
  expect(container.querySelector('dialog')).toBeNull();
  expect(ringValues()[0]).toBe('42 / 40 kcal');
  expect(ringValues()[1]).toMatch(/^9 \/ /);
  expect(store.getState().snapshot.ledger).toEqual(ledger);
});
