import { expect, jest, test } from '@jest/globals';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../App.jsx';
import { MINUTE_MS } from '../content/activityRules.js';
import { createAppStore } from '../store/appStore.js';
import { seedSnapshot } from '../store/snapshot.js';

/** FEAT-004 / TASK-002 / AC-002: Both periods share the calendar and reflect committed daily totals. */
test('switches trend windows without moving the calendar and refreshes both views after a save', async () => {
  const now = new Date(2024, 2, 10, 12);
  jest.useFakeTimers({ now, doNotFake: ['queueMicrotask'] });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '#/progress');
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  try {
    const seed = seedSnapshot(now);
    const today = '2024-03-10';
    const sample = { ...seed.sampleRows[0], date: today, exerciseMs: 12 * MINUTE_MS,
      steps: 900, activeCalories: 25 };
    const earlier = { ...sample, date: '2024-02-15', exerciseMs: MINUTE_MS, steps: 100 };
    const storage = {
      getItem: () => JSON.stringify({ ...seed, sampleRows: [sample, earlier] }),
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

    await act(() => root.render(<StrictMode><App store={store} /></StrictMode>));
    const [week, month] = container.querySelectorAll('[role="tab"]');
    const range = calendarDays().map((day) => day.dataset.heat);
    const exerciseDay = calendarDays().at(-1);
    expect(week.getAttribute('aria-selected')).toBe('true');
    expect(activePanel().textContent).toContain('7 days');
    expect(trend().querySelectorAll('.chart-hit')).toHaveLength(7);
    expect(trend().querySelector('.chart-hit').getAttribute('aria-label')).toContain('Mar 4, 2024');
    expect(range).toHaveLength(28);
    expect([range[0], range.at(-1)]).toEqual(['2024-02-12', today]);
    expect(container.querySelector('.exercise-calendar .tag').textContent).toBe('Last 28 days');
    expect(exerciseDay.textContent).toBe('10');
    expect(bests()).toEqual(['900 steps', '12 min', '25 kcal']);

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
    expect(container.querySelector('.heat-detail').textContent).toBe('Mar 10, 2024 · 31 min');
    expect(bests()).toEqual(['1,250 steps', '31 min', '75 kcal']);

    await act(() => week.click());
    expect(readings()).toEqual(expectedReadings);
    expect(calendarDays().map((day) => day.dataset.heat)).toEqual(range);
    expect(bests()).toEqual(['1,250 steps', '31 min', '75 kcal']);
    const currentPoint = trend().querySelector('.chart-hit:last-child');
    await act(() => currentPoint.focus());
    expect(activePanel().querySelector('.tooltip').textContent).toBe(expectedReadings[0]);
    await act(() => currentPoint.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter', bubbles: true, cancelable: true,
    })));
    expect(currentPoint.getAttribute('aria-pressed')).toBe('true');
  } finally {
    await act(() => root.unmount());
    container.remove();
    window.history.replaceState(null, '', '/');
    jest.useRealTimers();
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});
