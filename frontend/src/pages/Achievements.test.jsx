import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../App.jsx';
import { MINUTE_MS } from '../content/activityRules.js';
import { badgeCatalog } from '../content/badges.js';
import { createAppStore } from '../store/appStore.js';
import Achievements from './Achievements.jsx';

let container;
let root;
let matchMediaDescriptor;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  window.history.replaceState(null, '', '#/achievements');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  if (matchMediaDescriptor) {
    Object.defineProperty(window, 'matchMedia', matchMediaDescriptor);
  } else {
    delete window.matchMedia;
  }
  container.remove();
  window.history.replaceState(null, '', '/');
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

function storeFactory() {
  let saved = null;
  const storage = { getItem: () => saved, setItem: (key, value) => { saved = value; } };
  return () => createAppStore({ getStorage: () => storage });
}

async function render(view) {
  await act(() => root.render(<StrictMode>{view}</StrictMode>));
}

async function logWalk(store, durationMinutes) {
  await act(() => {
    expect(store.dispatch({
      type: 'append-manual-activity', activity: { activityType: 'walk', durationMinutes },
    }).ok).toBe(true);
  });
}

const exerciseBadge = badgeCatalog.find(({ rule }) => rule?.metric === 'exerciseMs');
const sampleBadge = badgeCatalog.find(({ sample }) => sample);

function cardFor(badge) {
  return container.querySelector(`button[data-badge="${badge.id}"]`);
}

/** FEAT-005 / TASK-002 / AC-002: Details reveal immediately with stable focus in both motion modes. */
test.each([false, true])('reveals badge details with reduced motion set to %s', async (reduced) => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query) => ({ matches: query === '(prefers-reduced-motion: no-preference)' && !reduced }),
  });
  const reopen = storeFactory();
  await render(<App store={reopen()} />);

  const card = cardFor(exerciseBadge);
  const details = document.getElementById(card.getAttribute('aria-controls'));
  const animate = jest.fn(() => ({ finished: new Promise(() => {}) }));
  card.animate = animate;
  expect(card.querySelector('.tag').textContent).toBe('Locked');
  expect(cardFor(sampleBadge).querySelector('.tag').textContent).toBe('Sample unlocked');
  expect(details.hidden).toBe(true);

  card.focus();
  await act(() => card.click());
  expect(card.getAttribute('aria-expanded')).toBe('true');
  expect(details.hidden).toBe(false);
  expect(details.textContent).toBe(exerciseBadge.details);
  expect(document.activeElement).toBe(card);
  expect(animate).toHaveBeenCalledTimes(reduced ? 0 : 1);

  await act(() => card.click());
  expect(card.getAttribute('aria-expanded')).toBe('false');
  expect(details.hidden).toBe(true);
  expect(document.activeElement).toBe(card);
});

/** FEAT-005 / TASK-002 / AC-002: Earned status and fresh feedback render without waiting on motion. */
test('announces an unlock from Today without replay on navigation, rerender, or reload', async () => {
  window.history.replaceState(null, '', '#/today');
  const reopen = storeFactory();
  const store = reopen();
  await render(<App store={store} />);
  const status = container.querySelector('[aria-label="Badge unlocks"]');
  expect(status.textContent).toBe('');
  await logWalk(store, exerciseBadge.rule.threshold / MINUTE_MS);

  const notice = status.querySelector('.notice');
  expect(notice.textContent).toBe(`Badge unlocked: ${exerciseBadge.title}`);
  await act(() => {
    window.history.replaceState(null, '', '#/achievements');
    window.dispatchEvent(new Event('hashchange'));
  });
  expect(cardFor(exerciseBadge).querySelector('.tag').textContent).toBe('Earned');
  await act(() => { store.dispatch({ type: 'set-theme', theme: 'dark' }); });
  expect(status.querySelector('.notice')).toBe(notice);

  await render(<App key="reload" store={reopen()} />);
  expect(cardFor(exerciseBadge).querySelector('.tag').textContent).toBe('Earned');
  expect(container.querySelector('[aria-label="Badge unlocks"]').textContent).toBe('');
});

/** FEAT-005 / TASK-002 / AC-002: Shows user-only progress and a completed wall with no target. */
test('uses the configured progress target and replaces it after all badges are earned', async () => {
  const reopen = storeFactory();
  const store = reopen();
  await render(<App store={store} />);

  const meter = container.querySelector('.badge-progress');
  expect(meter.getAttribute('aria-label')).toBe(`Progress toward ${exerciseBadge.title}`);
  expect(meter.max).toBe(exerciseBadge.rule.threshold);
  expect(meter.value).toBe(0);
  await logWalk(store, 1);
  expect(meter.value).toBe(MINUTE_MS);
  expect(meter.getAttribute('aria-valuetext')).toMatch(/^1 \/ .*min of your own exercise$/);

  const { snapshot } = store.getState();
  const earnedBadgeIds = badgeCatalog.filter(({ rule }) => rule).map(({ id }) => id);
  await render(<Achievements snapshot={{ ...snapshot, earnedBadgeIds }} />);
  expect(container.querySelector('.badge-progress')).toBeNull();
  expect(container.querySelector('.badge-progress-card h2').textContent).toBe('All badges earned');
});
