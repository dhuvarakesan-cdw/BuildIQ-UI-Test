import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, jest, test } from '@jest/globals';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../App.jsx';
import { MINUTE_MS } from '../content/activityRules.js';
import { workoutCatalog } from '../content/workouts.js';
import { createAppStore } from '../store/appStore.js';
import { seedSnapshot } from '../store/snapshot.js';

function mountProgress(now) {
  const previousUrl = window.location.href;
  jest.useFakeTimers({ now, doNotFake: ['queueMicrotask'] });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '#/progress');
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  return {
    container,
    render: (store) => act(() => root.render(<StrictMode><App store={store} /></StrictMode>)),
    async cleanup() {
      await act(() => root.unmount());
      container.remove();
      window.history.replaceState(null, '', previousUrl);
      jest.useRealTimers();
      delete globalThis.IS_REACT_ACT_ENVIRONMENT;
    },
  };
}

/** FEAT-004 / TASK-002 / AC-002 and TASK-003 / AC-003: Range switching, manual saves, historical bests, and accessible details. */
test('switches trend windows and refreshes both views without losing older bests', async () => {
  const now = new Date(2024, 2, 10, 12);
  const { container, render, cleanup } = mountProgress(now);

  try {
    const seed = seedSnapshot(now);
    const today = '2024-03-10';
    const sample = { ...seed.sampleRows[0], date: today, exerciseMs: 12 * MINUTE_MS,
      steps: 900, activeCalories: 25 };
    const earlier = { ...sample, date: '2024-02-15', exerciseMs: MINUTE_MS, steps: 100 };
    const recordDay = { ...sample, date: '2024-01-01', steps: 2000 };
    const storage = {
      getItem: () => JSON.stringify({ ...seed, sampleRows: [sample, earlier, recordDay] }),
      setItem: jest.fn(),
    };
    const store = createAppStore({ now: () => now, getStorage: () => storage });
    const activePanel = () => container.querySelector('[role="tabpanel"]:not([hidden])');
    const trend = () => activePanel().querySelector('[aria-label="Steps chart"]');
    const calendarDays = () => Array.from(container.querySelectorAll('.heat-day'));
    const bests = () => Array.from(container.querySelectorAll('.metric-number'), (entry) => (
      entry.textContent
    ));
    const readings = () => Array.from(activePanel().querySelectorAll('.chart-hit:last-child'), (
      point,
    ) => point.getAttribute('aria-label'));

    await render(store);
    const [week, month] = container.querySelectorAll('[role="tab"]');
    const range = calendarDays().map((day) => day.dataset.heat);
    const exerciseDay = calendarDays().at(-1);
    const earlierCell = container.querySelector('[aria-label="Feb 15, 2024 · 1 min"]');
    const calendarDetail = container.querySelector('.heat-detail');
    expect(week.getAttribute('aria-selected')).toBe('true');
    expect(activePanel().textContent).toContain('7 days');
    expect(trend().querySelectorAll('.chart-hit')).toHaveLength(7);
    expect(trend().querySelector('.chart-hit').getAttribute('aria-label')).toContain('Mar 4, 2024');
    expect(range).toHaveLength(28);
    expect([range[0], range.at(-1)]).toEqual(['2024-02-12', today]);
    expect(container.querySelector('.exercise-calendar .tag').textContent).toBe('Last 28 days');
    expect(exerciseDay.textContent).toBe('10');
    expect(bests()).toEqual(['2,000 steps', '12 min', '25 kcal']);
    expect(earlierCell.textContent).toBe('15');
    await act(() => earlierCell.click());
    expect(earlierCell.getAttribute('aria-pressed')).toBe('true');
    expect(calendarDetail.textContent).toBe('Feb 15, 2024 · 1 min');

    await act(() => week.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'ArrowRight', bubbles: true,
    })));
    expect(document.activeElement).toBe(month);
    expect(month.getAttribute('aria-selected')).toBe('true');
    expect(activePanel().textContent).toContain('30 days');
    expect(trend().querySelectorAll('.chart-hit')).toHaveLength(30);
    expect(trend().querySelector('.chart-hit').getAttribute('aria-label')).toContain('Feb 10, 2024');
    expect(trend().querySelector('[aria-label="Feb 15, 2024 · 100 steps"]')).not.toBeNull();
    expect(calendarDays().map((day) => day.dataset.heat)).toEqual(range);
    expect(calendarDetail.textContent).toBe('Feb 15, 2024 · 1 min');
    expect(earlierCell.getAttribute('aria-pressed')).toBe('true');
    await act(() => exerciseDay.click());

    let save;
    await act(() => {
      save = store.dispatch({
        type: 'append-manual-activity',
        activity: { activityType: 'walk', durationMinutes: 19, steps: 350, activeCalories: 50 },
      });
    });
    expect(save.ok).toBe(true);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    const expectedReadings = ['Mar 10, 2024 · 1,250 steps', 'Mar 10, 2024 · 31 min',
      'Mar 10, 2024 · 75 kcal'];
    expect(readings()).toEqual(expectedReadings);
    expect(exerciseDay.getAttribute('aria-label')).toBe('Mar 10, 2024 · 31 min');
    expect(exerciseDay.dataset.level).toBe('3');
    expect(calendarDetail.textContent).toBe('Mar 10, 2024 · 31 min');
    expect(bests()).toEqual(['2,000 steps', '31 min', '75 kcal']);

    await act(() => week.click());
    expect(readings()).toEqual(expectedReadings);
    expect(calendarDays().map((day) => day.dataset.heat)).toEqual(range);
    expect(bests()).toEqual(['2,000 steps', '31 min', '75 kcal']);
    const currentPoint = trend().querySelector('.chart-hit:last-child');
    const tooltip = () => activePanel().querySelector('.tooltip');
    await act(() => currentPoint.dispatchEvent(new Event('pointerover', { bubbles: true })));
    const pointerReading = tooltip().textContent;
    expect(pointerReading).toBe(expectedReadings[0]);
    await act(() => currentPoint.dispatchEvent(new Event('pointerout', { bubbles: true })));
    expect(tooltip()).toBeNull();
    await act(() => currentPoint.focus());
    expect(document.activeElement).toBe(currentPoint);
    expect(tooltip().textContent).toBe(pointerReading);
    await act(() => currentPoint.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter', bubbles: true, cancelable: true,
    })));
    expect(currentPoint.getAttribute('aria-pressed')).toBe('true');
  } finally {
    await cleanup();
  }
});

/** FEAT-004 / TASK-003 / AC-003: A guided save updates only exercise and renders final values without animation. */
test('renders empty history and shows final guided exercise values with motion disabled', async () => {
  const now = new Date(2025, 0, 2, 12);
  const { container, render, cleanup } = mountProgress(now);
  const style = document.createElement('style');

  try {
    style.textContent = readFileSync(
      join(dirname(expect.getState().testPath), '../styles/components.css'), 'utf8',
    );
    document.head.append(style);
    const snapshot = { ...seedSnapshot(now), sampleRows: [] };
    const storage = { getItem: () => JSON.stringify(snapshot), setItem: jest.fn() };
    const sessionId = 'progress-session';
    const [workout] = workoutCatalog;
    let elapsedMs = 0;
    const store = createAppStore({
      now: () => now,
      getStorage: () => storage,
      createSessionId: () => sessionId,
      isHidden: () => false,
      monotonicNow: () => elapsedMs,
    });
    const bests = () => Array.from(container.querySelectorAll('.metric-number'), (entry) => (
      entry.textContent
    ));
    const readings = () => Array.from(container.querySelectorAll('.chart-hit:last-child'), (
      point,
    ) => point.getAttribute('aria-label'));
    const emptyReadings = ['Jan 2, 2025 · — steps', 'Jan 2, 2025 · — min', 'Jan 2, 2025 · — kcal'];

    await render(store);
    expect(bests()).toEqual(['— steps', '— min', '— kcal']);
    expect(readings()).toEqual(emptyReadings);
    expect(container.querySelector('.heat-detail').textContent).toBe('Jan 2, 2025 · 0 min');
    expect(container.querySelector('.chart-bars')).toBeNull();

    await act(() => {
      expect(store.dispatch({ type: 'start-session', workoutId: workout.id }).ok).toBe(true);
      elapsedMs = 90_000;
      expect(store.dispatch({ type: 'open-end-confirmation', sessionId }).ok).toBe(true);
    });
    expect(readings()).toEqual(emptyReadings);
    await act(() => {
      expect(store.dispatch({ type: 'finalize-session', sessionId }).ok).toBe(true);
    });

    expect(JSON.parse(storage.setItem.mock.lastCall[1]).ledger).toMatchObject([
      { source: 'session', date: '2025-01-02', durationMs: 90_000 },
    ]);
    expect(readings()).toEqual([emptyReadings[0], 'Jan 2, 2025 · 1.5 min', emptyReadings[2]]);
    expect(bests()).toEqual(['— steps', '1.5 min', '— kcal']);
    expect(container.querySelector('.heat-detail').textContent).toBe('Jan 2, 2025 · 1.5 min');
    const exerciseBar = container.querySelector('[aria-label="Exercise minutes chart"] .chart-bars');
    expect(Number(exerciseBar.getAttribute('height'))).toBeGreaterThan(0);

    const reducedMotion = Array.from(style.sheet.cssRules).find((rule) => (
      rule.media?.mediaText === '(prefers-reduced-motion: reduce)'
    ));
    const animationOverride = Array.from(reducedMotion.cssRules).find((rule) => (
      rule.style?.getPropertyPriority('animation') === 'important'
      && rule.selectorText.split(',').some((selector) => exerciseBar.matches(selector.trim()))
    ));
    expect(animationOverride.style.getPropertyValue('animation').trim()).toMatch(/\bnone$/);
  } finally {
    style.remove();
    await cleanup();
  }
});
