import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import { WORKOUT_START_EVENT } from '../components/workouts/WorkoutDetails.jsx';
import { workoutCatalog } from '../content/workouts.js';
import { durationMinutes, durationMinutesSeconds } from '../formats.js';
import Workouts from './Workouts.jsx';

let container;
let root;
let dialogShim;
const cardio = workoutCatalog.filter(({ type }) => type === 'Cardio');
const beginners = workoutCatalog.filter(({ difficulty }) => difficulty === 'Beginner');
const beginnerCardio = cardio.filter(({ difficulty }) => difficulty === 'Beginner');

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '#/workouts');
  container = document.createElement('main');
  document.body.append(container);
  root = createRoot(container);

  const dialogPrototype = HTMLDialogElement.prototype;
  dialogShim = typeof dialogPrototype.showModal !== 'function';
  if (dialogShim) {
    dialogPrototype.showModal = function showModal() { this.open = true; };
    dialogPrototype.close = function close() { this.open = false; };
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

async function renderWorkouts() {
  await act(() => root.render(<StrictMode><Workouts /></StrictMode>));
}

function button(label, scope = container) {
  return Array.from(scope.querySelectorAll('button'))
    .find((element) => element.textContent.trim() === label);
}

async function click(element) {
  await act(() => element.click());
}

async function search(input, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  await act(() => {
    valueSetter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function expectResults(workouts) {
  const headings = container.querySelectorAll('article h3');
  expect(Array.from(headings, (heading) => heading.textContent))
    .toEqual(workouts.map(({ name }) => name));
  const label = workouts.length === 1 ? 'workout' : 'workouts';
  expect(container.querySelector('[role="status"]').textContent)
    .toBe(`${workouts.length} ${label}`);
}

function expectSelected(labels) {
  const selected = container.querySelectorAll('button.chip[aria-pressed="true"]');
  expect(Array.from(selected, (chip) => chip.textContent.trim())).toEqual(labels);
}

function detailsTrigger(workout) {
  const card = Array.from(container.querySelectorAll('article'))
    .find((article) => article.querySelector('h3').textContent === workout.name);
  expect(card).toBeDefined();
  return button('View details', card);
}

/** FEAT-002 / TASK-004 / AC-004: Type and difficulty intersect and expose selected chips. */
test('intersects type and difficulty and toggles difficulty off independently', async () => {
  await renderWorkouts();
  expectResults(workoutCatalog);
  expectSelected(['All']);
  expect(beginnerCardio.length).toBeGreaterThan(0);
  expect(beginnerCardio.length).toBeLessThan(cardio.length);
  expect(beginnerCardio.length).toBeLessThan(beginners.length);

  await click(button('Cardio'));
  expectResults(cardio);
  expectSelected(['Cardio']);
  expect(button('All').getAttribute('aria-pressed')).toBe('false');

  await click(button('Beginner'));
  expectResults(beginnerCardio);
  expectSelected(['Cardio', 'Beginner']);

  await click(button('Beginner'));
  expectResults(cardio);
  expectSelected(['Cardio']);
  expect(button('Beginner').getAttribute('aria-pressed')).toBe('false');
});

/** FEAT-002 / TASK-004 / AC-004: Search combines with filters and empty results can be reset. */
test('narrows filtered results by search and clears all criteria from the empty state', async () => {
  await renderWorkouts();
  const [allowed] = beginnerCardio;
  const excluded = beginners.find(({ type }) => type !== 'Cardio');
  const input = container.querySelector('input[type="search"]');

  await search(input, excluded.name);
  expectResults([excluded]);

  await click(button('Cardio'));
  expectResults([]);
  await click(button('Beginner'));
  await search(input, allowed.name);
  expectResults([allowed]);
  expectSelected(['Cardio', 'Beginner']);

  await search(input, excluded.name);
  expectResults([]);
  expect(container.textContent).toContain('No workouts found');
  const clear = button('Clear filters');
  await click(clear);

  expect(clear.isConnected).toBe(false);
  expect(input.value).toBe('');
  expect(document.activeElement).toBe(input);
  expectSelected(['All']);
  expectResults(workoutCatalog);
});

/** FEAT-002 / TASK-004 / AC-004: Reduced-motion discovery updates without an animation wait. */
test('replaces and restores results immediately under a reduced-motion preference', async () => {
  const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  const reducedMotion = '(prefers-reduced-motion: reduce)';
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (media) => ({ matches: media === reducedMotion, media }),
  });
  jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });

  try {
    await renderWorkouts();
    expectResults(workoutCatalog);
    await click(button('Cardio'));
    expectResults(cardio);
    expectSelected(['Cardio']);

    await click(button('All'));
    expectResults(workoutCatalog);
    expectSelected(['All']);
  } finally {
    jest.useRealTimers();
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', originalMatchMedia);
    } else {
      delete window.matchMedia;
    }
  }
});

/** FEAT-002 / TASK-004 / AC-004: Details preserve exercise order and Start hands off the selected ID. */
test('shows ordered details, closes without starting, and starts only the selected workout', async () => {
  await renderWorkouts();
  const [closedWorkout] = workoutCatalog;
  const selectedWorkout = workoutCatalog.find(({ id }) => id !== closedWorkout.id);
  const onStart = jest.fn(({ accept }) => accept());
  const subscription = new AbortController();
  window.addEventListener(WORKOUT_START_EVENT, ({ detail }) => onStart(detail), {
    signal: subscription.signal,
  });

  try {
    const trigger = detailsTrigger(closedWorkout);
    await click(trigger);
    const closedDialog = container.querySelector('dialog[open]');
    expect(closedDialog.querySelector('h3').textContent).toBe(closedWorkout.name);
    expect(onStart).not.toHaveBeenCalled();

    await click(button('Close', closedDialog));
    expect(container.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(onStart).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/workouts');

    await click(detailsTrigger(selectedWorkout));
    const dialog = container.querySelector('dialog[open]');
    expect(dialog.querySelector('h2').textContent).toBe('Workout Details');
    expect(dialog.querySelector('h3').textContent).toBe(selectedWorkout.name);
    expect(dialog.textContent).toContain(selectedWorkout.description);
    expect(dialog.textContent).toContain(durationMinutes(selectedWorkout.durationMs));
    expect(dialog.textContent).toContain(`${selectedWorkout.intensity} intensity`);
    expect(dialog.textContent).toContain(selectedWorkout.difficulty);
    const exercises = Array.from(dialog.querySelectorAll('ol li'), (row) => (
      Array.from(row.querySelectorAll('span'), (cell) => cell.textContent)
    ));
    expect(exercises).toEqual(selectedWorkout.exercises.map(({ name, durationMs }) => (
      [name, durationMinutesSeconds(durationMs)]
    )));
    expect(onStart).not.toHaveBeenCalled();

    await click(button('Start', dialog));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ workoutId: selectedWorkout.id }));
    expect(container.querySelector('dialog')).toBeNull();
    expect(window.location.hash).toBe('#/live-session');
  } finally {
    subscription.abort();
  }
});
