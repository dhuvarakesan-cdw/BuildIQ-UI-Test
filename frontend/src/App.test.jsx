import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { StrictMode, act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { Dialog } from './components/ui/index.jsx';
import { WORKOUT_START_EVENT } from './components/workouts/WorkoutDetails.jsx';
import { workoutCatalog } from './content/workouts.js';
import { durationMinutes, durationMinutesSeconds } from './formats.js';
import Workouts from './pages/Workouts.jsx';
import { createAppStore } from './store/appStore.js';
import { seedSnapshot } from './store/snapshot.js';

let container;
let root;
const dialogPrototype = HTMLDialogElement.prototype;
const needsDialogShim = typeof dialogPrototype.showModal !== 'function';

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '/');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);

  if (needsDialogShim) {
    dialogPrototype.showModal = function showModal() { this.open = true; };
    dialogPrototype.close = function close() { this.open = false; };
  }
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  if (needsDialogShim) {
    delete dialogPrototype.showModal;
    delete dialogPrototype.close;
  }
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function render(element) {
  await act(() => root.render(<StrictMode>{element}</StrictMode>));
}

async function click(element) {
  await act(() => element.click());
}

async function search(input, query) {
  await act(() => {
    const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    set.call(input, query);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function selectRoute(link) {
  await act(() => {
    window.history.replaceState(null, '', link.href);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

function DialogView({ dismissLabel, onPrimary }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open dialog</button>
      <Dialog
        open={open}
        title="Dialog fixture"
        onClose={() => setOpen(false)}
        dismissLabel={dismissLabel}
        primaryAction={{ label: 'Primary action', onClick: onPrimary }}
      />
    </>
  );
}

const routePrimaryAction = jest.fn();

function TodayView() {
  return <DialogView onPrimary={routePrimaryAction} />;
}

function DetailsFixture({ open, workout, onClose, returnFocusRef }) {
  return <Dialog open={open} title={workout.name} onClose={onClose} returnFocusRef={returnFocusRef} />;
}

function WorkoutsWithDetails() {
  return <Workouts Details={DetailsFixture} />;
}

/** FEAT-002 / TASK-002 / AC-002: Intersects search and chips, then clears all criteria. */
test('combines the gallery criteria and recovers from no matches', async () => {
  await render(<App />);
  await selectRoute(container.querySelector('nav a[href="#/workouts"]'));

  const input = container.querySelector('input[type="search"]');
  const [all, cardio, , , beginner, intermediate] = container.querySelectorAll('.chip');
  const count = container.querySelector('#workout-count');
  const names = () => Array.from(container.querySelectorAll('.workout h3'), (title) => (
    title.textContent
  ));
  const catalogNames = workoutCatalog.map(({ name }) => name);

  expect(input.labels[0].textContent).toBe('Search workouts');
  expect(names()).toEqual(catalogNames);
  await click(cardio);
  expect(names()).toEqual(['Rhythm walk', 'Rhythm surge']);
  await click(beginner);
  expect(names()).toEqual(['Rhythm walk']);
  expect(count.textContent).toBe('1 workout');
  expect(cardio.getAttribute('aria-pressed')).toBe('true');
  expect(beginner.getAttribute('aria-pressed')).toBe('true');
  await click(beginner);
  expect(beginner.getAttribute('aria-pressed')).toBe('false');
  expect(names()).toEqual(['Rhythm walk', 'Rhythm surge']);

  await click(beginner);
  await search(input, '  SuRgE  ');
  expect(names()).toEqual([]);
  expect(count.textContent).toBe('0 workouts');
  expect(container.querySelector('.empty h2').textContent).toBe('No workouts found');
  await click(intermediate);
  expect(names()).toEqual(['Rhythm surge']);
  await click(beginner);
  const clear = container.querySelector('.empty button');
  expect(clear.textContent).toBe('Clear filters');
  await click(clear);
  expect(input.value).toBe('');
  expect(document.activeElement).toBe(input);
  expect(all.getAttribute('aria-pressed')).toBe('true');
  expect(beginner.getAttribute('aria-pressed')).toBe('false');
  expect(names()).toEqual(catalogNames);
});

/** FEAT-002 / TASK-002 / AC-002: Preserves search and chip selections across details and theme. */
test('keeps the gallery result set while details opens and the theme changes', async () => {
  const store = createAppStore({ getStorage: () => ({ getItem: () => null, setItem: jest.fn() }) });
  window.history.replaceState(null, '', '#/workouts');
  await render(<App store={store} views={{ workouts: WorkoutsWithDetails }} />);
  const input = container.querySelector('input[type="search"]');
  const [, cardio, , , beginner] = container.querySelectorAll('.chip');
  await click(cardio);
  await click(beginner);
  await search(input, 'rhythm');

  const trigger = container.querySelector('.workout button');
  await click(trigger);
  expect(container.querySelector('dialog[open] h2').textContent).toBe('Rhythm walk');
  await act(() => { store.dispatch({ type: 'set-theme', theme: 'dark' }); });
  await click(container.querySelector('dialog button[aria-label="Close dialog"]'));

  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(input.value).toBe('rhythm');
  expect(cardio.getAttribute('aria-pressed')).toBe('true');
  expect(beginner.getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelector('#workout-count').textContent).toBe('1 workout');
});

/** 624e20a027d24754acc23486cb01f604 / TASK-003 / AC-003: Dismissal restores focus and Start sends only the selected ID. */
test('shows the selected workout and starts only on explicit acceptance', async () => {
  const [, workout] = workoutCatalog;
  const storage = { getItem: () => null, setItem: jest.fn() };
  const store = createAppStore({ getStorage: () => storage, createSessionId: () => 'selected-workout' });
  const onStart = jest.fn();
  window.addEventListener(WORKOUT_START_EVENT, onStart);

  try {
    window.history.replaceState(null, '', '#/workouts');
    await render(<App store={store} />);
    const trigger = container.querySelector(`button[aria-describedby="workout-title-${workout.id}"]`);
    await click(trigger);

    const dialog = container.querySelector('dialog[open]');
    expect(dialog.querySelector('h2').textContent).toBe('Workout Details');
    expect(document.activeElement).toBe(dialog.querySelector('h2'));
    expect(dialog.querySelector('h3').textContent).toBe(workout.name);
    expect(Array.from(dialog.querySelectorAll('.tag'), (tag) => tag.textContent)).toEqual([
      durationMinutes(workout.durationMs), `${workout.intensity} intensity`, workout.difficulty,
    ]);
    expect(dialog.querySelector('h4').textContent).toBe('Exercises');
    expect(Array.from(dialog.querySelectorAll('ol li'), (item) => item.textContent)).toEqual(
      workout.exercises.map(({ name, durationMs }) => `${name}${durationMinutesSeconds(durationMs)}`),
    );
    const [close, start] = dialog.querySelectorAll('footer button');
    expect([close.textContent, start.textContent]).toEqual(['Close', 'Start']);

    await click(close);
    expect(container.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await click(trigger);
    await click(container.querySelector('dialog button[aria-label="Close dialog"]'));
    expect(container.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await click(trigger);
    await act(() => {
      container.querySelector('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(container.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(onStart).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/workouts');

    await click(trigger);
    const navigated = new Promise((resolve) => {
      window.addEventListener('hashchange', resolve, { once: true });
    });
    await click(container.querySelector('dialog footer .btn-primary'));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart.mock.calls[0][0].detail.workoutId).toBe(workout.id);
    expect(store.getState().snapshot.checkpoint).toMatchObject({ workoutId: workout.id });
    expect(window.location.hash).toBe('#/live-session');
    await act(() => navigated);
    expect(container.querySelector('dialog')).toBeNull();
    const heading = container.querySelector('main h1');
    expect(heading.textContent).toBe('Live Session');
    expect(document.activeElement).toBe(heading);
  } finally {
    window.removeEventListener(WORKOUT_START_EVENT, onStart);
  }
});

/** FEAT-003 / TASK-001 / AC-001: Requires explicit discard before replacing an unusable checkpoint. */
test('explains why Start is blocked and lets the user discard only the unusable session', async () => {
  const checkpoint = {
    sessionId: 'obsolete-session', workoutId: 'obsolete-workout', exerciseIndex: 0,
    activeMs: 0, remainingMs: 40_000,
  };
  const storage = {
    getItem: () => JSON.stringify({ ...seedSnapshot(new Date()), checkpoint }),
    setItem: jest.fn(),
  };
  const store = createAppStore({ getStorage: () => storage, createSessionId: () => 'replacement' });
  window.history.replaceState(null, '', '#/workouts');
  await render(<App store={store} />);
  await click(container.querySelector('.workout button'));

  const start = container.querySelector('dialog footer .btn-primary');
  await click(start);
  expect(window.location.hash).toBe('#/workouts');
  expect(container.querySelector('dialog [role="alert"]').textContent).toMatch(/saved session/i);
  expect(store.getState().snapshot.checkpoint).toEqual(checkpoint);
  expect(storage.setItem).not.toHaveBeenCalled();

  const discard = Array.from(container.querySelectorAll('dialog button')).find((button) => (
    button.textContent === 'Discard unusable session'
  ));
  await click(discard);
  expect(store.getState().snapshot).toMatchObject({ checkpoint: null, ledger: [] });
  expect(window.location.hash).toBe('#/workouts');

  const navigated = new Promise((resolve) => {
    window.addEventListener('hashchange', resolve, { once: true });
  });
  await click(start);
  expect(store.getState().snapshot.checkpoint.sessionId).toBe('replacement');
  expect(window.location.hash).toBe('#/live-session');
  await act(() => navigated);
});

/** FEAT-000 / TASK-003 / AC-004: Selects hash routes without running a pending action. */
test('defaults to Today and selects shared routes without committing the dialog action', async () => {
  routePrimaryAction.mockClear();
  await render(<App views={{ today: TodayView }} />);
  const nav = container.querySelector('nav[aria-label="Activity"]');
  const [today, ...destinations] = nav.querySelectorAll('a');
  expect(today.getAttribute('href')).toBe('#/today');
  expect(nav.querySelector('[aria-current="page"]')).toBe(today);
  expect(destinations.map((link) => link.getAttribute('href'))).toEqual([
    '#/workouts', '#/live-session', '#/progress', '#/achievements',
  ]);
  await click(container.querySelector('main > button'));
  expect(container.querySelector('dialog[open]')).not.toBeNull();

  for (const destination of destinations) {
    await selectRoute(destination);
    const heading = container.querySelector('main h1');
    expect(nav.querySelector('[aria-current="page"]')).toBe(destination);
    expect(heading.textContent).toBe(destination.textContent);
    expect(container.querySelector('dialog')).toBeNull();
    expect(routePrimaryAction).not.toHaveBeenCalled();
  }
});

/** 963bd53e231f49a7a0ede8ddaeb8c47a / TASK-002 / AC-003: Preserves the view and restores the saved theme. */
test('persists theme and applies store updates without resetting the route or open dialog', async () => {
  let saved = null;
  const storage = {
    getItem: () => saved,
    setItem: (key, value) => { saved = value; },
  };
  const options = { getStorage: () => storage };
  const store = createAppStore(options);
  const views = { workouts: TodayView };
  window.history.replaceState(null, '', '#/workouts');
  await render(<App store={store} views={views} />);
  const toggle = container.querySelector('button[aria-label="Dark theme"]');

  await click(toggle);
  expect(store.getState().snapshot.theme).toBe('dark');
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  expect(document.documentElement.style.colorScheme).toBe('dark');

  await click(container.querySelector('main > button'));
  const dialog = container.querySelector('dialog[open]');
  expect(dialog).not.toBeNull();
  await act(() => { store.dispatch({ type: 'set-theme', theme: 'light' }); });
  expect(container.querySelector('dialog[open]')).toBe(dialog);
  expect(document.documentElement.style.colorScheme).toBe('light');
  expect(window.location.hash).toBe('#/workouts');

  await click(dialog.querySelector('button[aria-label="Close dialog"]'));
  await click(toggle);
  await render(<App key="reloaded" store={createAppStore(options)} views={views} />);
  expect(container.querySelector('button[aria-label="Dark theme"]')
    .getAttribute('aria-pressed')).toBe('true');
  expect(document.documentElement.style.colorScheme).toBe('dark');
  expect(container.querySelector('nav [aria-current="page"]').textContent).toBe('Workouts');
});

/** 963bd53e231f49a7a0ede8ddaeb8c47a / TASK-002 / AC-004: Failed saves are visible without blocking actions. */
test('reports a failed save across navigation and clears the warning after a successful save', async () => {
  const storage = { getItem: () => null, setItem: jest.fn() };
  const store = createAppStore({ getStorage: () => storage });
  await render(<App store={store} views={{ workouts: TodayView }} />);
  const status = container.querySelector('main [role="status"]');
  expect(status.textContent).toBe('');

  storage.setItem.mockImplementationOnce(() => { throw new DOMException('Full', 'QuotaExceededError'); });
  const targets = { move: 450, exercise: 35, stand: 9 };
  await act(() => { store.dispatch({ type: 'set-targets', targets }); });
  expect(status.textContent).toMatch(/could not be saved.*reload/);
  expect(status.textContent).not.toContain('Clear');
  expect(store.getState().snapshot.targets).toEqual(targets);

  const workouts = container.querySelector('nav a[href="#/workouts"]');
  await selectRoute(workouts);
  expect(workouts.getAttribute('aria-current')).toBe('page');
  expect(container.querySelector('main [role="status"]')).toBe(status);
  await click(container.querySelector('main > button'));
  expect(container.querySelector('dialog[open]')).not.toBeNull();
  await click(container.querySelector('dialog button[aria-label="Close dialog"]'));

  await click(container.querySelector('button[aria-label="Dark theme"]'));
  expect(status.textContent).toBe('');
});

/** 963bd53e231f49a7a0ede8ddaeb8c47a / TASK-002 / AC-004: Distinguishes unreadable data from blocked storage. */
test.each([
  ['unreadable', () => '{not a snapshot', /could not be read.*temporary.*Clear this site’s data/],
  ['blocked', () => { throw new DOMException('Blocked', 'SecurityError'); }, /storage is unavailable/],
])('keeps theme changes usable with %s storage', async (label, getItem, message) => {
  const storage = { getItem, setItem: jest.fn(), clear: jest.fn(), removeItem: jest.fn() };
  const store = createAppStore({ getStorage: () => storage });
  await render(<App store={store} />);
  const status = container.querySelector('main [role="status"]');
  expect(status.textContent).toMatch(message);

  const toggle = container.querySelector('button[aria-label="Dark theme"]');
  await click(toggle);
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  expect(status.textContent).toMatch(message);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.clear).not.toHaveBeenCalled();
  expect(storage.removeItem).not.toHaveBeenCalled();
});

/** FEAT-000 / TASK-003 / AC-004: Dismisses via Cancel or Close without running the action. */
test.each(['Cancel', 'Close', 'Close dialog'])('%s dismisses without submitting', async (label) => {
  const onPrimary = jest.fn();
  const dismissLabel = label === 'Close' ? 'Close' : undefined;
  await render(<DialogView dismissLabel={dismissLabel} onPrimary={onPrimary} />);
  const trigger = container.querySelector('button');
  trigger.focus();
  await click(trigger);

  const dialog = container.querySelector('dialog[open]');
  const dismiss = Array.from(dialog.querySelectorAll('button')).find((button) => (
    (button.getAttribute('aria-label') ?? button.textContent) === label
  ));
  await click(dismiss);
  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(onPrimary).not.toHaveBeenCalled();

  await click(trigger);
  const primary = container.querySelector('dialog button.btn-primary');
  expect(primary.textContent).toBe('Primary action');
  await click(primary);
  expect(onPrimary).toHaveBeenCalledTimes(1);
});
