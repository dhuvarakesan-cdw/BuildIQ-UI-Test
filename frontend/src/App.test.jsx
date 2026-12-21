import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { StrictMode, act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { Dialog } from './components/ui/index.jsx';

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

/** FEAT-000 / TASK-003 / AC-004: Applies the bound theme without changing the selected route. */
test('requests theme changes from the binding on the selected route', async () => {
  window.history.replaceState(null, '', '#/progress');
  const setTheme = jest.fn();
  await render(<App themeBinding={{ theme: 'dark', setTheme }} />);
  const toggle = container.querySelector('button[aria-label="Dark theme"]');
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  expect(document.documentElement.style.colorScheme).toBe('dark');

  await click(toggle);
  expect(setTheme).toHaveBeenCalledTimes(1);
  expect(setTheme).toHaveBeenCalledWith('light');
  expect(toggle.getAttribute('aria-pressed')).toBe('true');

  await render(<App themeBinding={{ theme: 'light', setTheme }} />);
  expect(toggle.getAttribute('aria-pressed')).toBe('false');
  expect(document.documentElement.style.colorScheme).toBe('light');
  expect(window.location.hash).toBe('#/progress');
  expect(container.querySelector('nav [aria-current="page"]').textContent).toBe('Progress');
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
