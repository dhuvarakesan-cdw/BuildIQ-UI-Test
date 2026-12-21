import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { StrictMode, act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { Dialog } from './components/ui/index.jsx';
import { createAppStore } from './store/appStore.js';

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
