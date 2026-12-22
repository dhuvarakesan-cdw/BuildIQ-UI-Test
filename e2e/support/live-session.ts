import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { activityLink, expectScreen, prepareStorage, savedBytes, timezoneId } from './browser-local';
import { expectMetric, expectRing } from './daily-activity';
import { workoutGallery } from './workout-discovery';

type Workout = Parameters<ReturnType<typeof workoutGallery>['viewDetails']>[0] & { id: string };
type Checkpoint = { sessionId: string; workoutId: string; exerciseIndex: number; remainingMs: number; activeMs: number };
type Totals = {
  exerciseMs: number;
  steps?: number;
  activeCalories?: number;
  standHours?: number;
  heartRateBpm?: number;
  sleepHours?: number;
};
type Snapshot = NonNullable<Parameters<typeof prepareStorage>[1]['snapshot']> & { checkpoint: Checkpoint | null };
type Fixture = {
  clock: { initialLocalDate: string; reopenLocalDate?: string; monotonicMs?: Record<string, number> };
  workouts?: Record<string, Workout>;
  selectedWorkoutId?: string;
  storage: { snapshot: Snapshot };
  startingTotals: Totals;
  expected: {
    savedCheckpoint?: Checkpoint;
    summary?: { outcome: 'completed' | 'ended'; activeMs: number };
    exerciseMsAfterReopenAndEnd?: number;
    exerciseMsAfterFinalizationAndReopen?: number;
    newLedgerEntriesAfterFinalizationAndReopen?: number;
  };
};

const seed: { fixtures: Record<string, Fixture>; scenarios: Record<string, string[]> } = JSON.parse(
  readFileSync(resolve(__dirname, '../fixtures/feat-003-guided-live-session.seed.json'), 'utf8'),
);

export { timezoneId };

export function liveFixture(criterion: string, record: string) {
  if (!seed.scenarios[criterion]?.includes(record) || !seed.fixtures[record]) {
    throw new Error(`Missing live session fixture ${record} for ${criterion}`);
  }
  return seed.fixtures[record];
}

export function selectedWorkout(fixture: Fixture) {
  const id = fixture.selectedWorkoutId ?? fixture.storage.snapshot.checkpoint?.workoutId;
  const workout = id && fixture.workouts?.[id];
  if (!workout) throw new Error('Missing selected workout in live session fixture');
  return workout;
}

export async function seedSession(page: Page, fixture: Fixture) {
  await prepareStorage(page, { snapshot: fixture.storage.snapshot });
  const start = new Date(`${fixture.clock.initialLocalDate}T12:00:00-04:00`);
  await page.clock.install({ time: new Date(start.getTime() - 60_000) });
  await page.clock.pauseAt(start);
  let elapsed = 0;
  return {
    async at(event: string) {
      const target = fixture.clock.monotonicMs?.[event];
      if (target === undefined || target < elapsed) throw new Error(`Invalid fixture clock event: ${event}`);
      if (target > elapsed) await page.clock.runFor(target - elapsed);
      elapsed = target;
    },
    async reopen() {
      await page.reload();
      elapsed = 0;
    },
  };
}

export async function sessionSnapshot(page: Page) {
  const bytes = await savedBytes(page);
  expect(bytes, 'saved Pulse snapshot').not.toBeNull();
  return JSON.parse(bytes!) as Omit<Snapshot, 'ledger'> & {
    ledger: Array<{ date: string; source: string; durationMs: number; workoutId?: string; sessionId?: string }>;
  };
}

export const exactName = (name: string) => ({ name, exact: true });
export const sessionButton = (page: Page, name: string) => page.getByRole('button', exactName(name));
export const endingDialog = (page: Page) => page.getByRole('dialog', exactName('Confirm Ending a Session'));

export async function workoutDetails(page: Page, workout: Workout) {
  await expect(workoutGallery(page).card(workout), `Approved workout "${workout.name}" must be in the gallery`).toBeVisible();
  await workoutGallery(page).viewDetails(workout).click();
  const dialog = page.getByRole('dialog', exactName('Workout Details'));
  await expect(dialog.getByRole('heading', exactName(workout.name))).toBeVisible();
  return dialog;
}

export async function expectExercise(page: Page, workout: Workout, index: number, state: 'running' | 'paused') {
  const timer = page.getByRole('article', exactName('Workout timer'));
  await expect(page.getByRole('main').getByText(workout.name, { exact: true })).toBeVisible();
  await expect(timer.getByRole('heading', exactName(workout.exercises[index].name))).toBeVisible();
  await expect(timer.getByText(`Exercise ${index + 1} of ${workout.exercises.length}`, { exact: true })).toBeVisible();
  const playback = timer.getByRole('status').filter({ hasText: /^(In progress|Paused)$/ });
  await expect(playback).toHaveText(state === 'running' ? 'In progress' : 'Paused');
}

export function durationText(durationMs: number) {
  const minutes = Math.floor(durationMs / 60_000);
  const seconds = (durationMs % 60_000) / 1_000;
  return minutes ? `${minutes} min ${seconds} sec` : `${seconds} sec`;
}

export async function expectSummary(page: Page, fixture: Fixture) {
  const { outcome, activeMs } = fixture.expected.summary!;
  const title = outcome === 'completed' ? 'Workout complete' : 'Session ended early';
  const heading = page.getByRole('heading', exactName(title));
  await expect(heading).toBeVisible();
  const summary = page.getByRole('article').filter({ has: heading });
  if (activeMs === 0) {
    await expect(summary.getByText('No active exercise time was recorded.', { exact: true })).toBeVisible();
  } else {
    await expect(summary.getByText(durationText(activeMs), { exact: true })).toBeVisible();
  }
}

export async function confirmEnd(page: Page, beforeConfirm: () => Promise<void>) {
  await sessionButton(page, 'End').click();
  const dialog = endingDialog(page);
  await expect(dialog).toBeVisible();
  await beforeConfirm();
  await dialog.getByRole('button', exactName('End session')).click();
}

export async function expectNoNewActivity(page: Page, fixture: Fixture) {
  expect((await sessionSnapshot(page)).ledger).toEqual(fixture.storage.snapshot.ledger);
}

export async function expectFinalizedLedger(page: Page, fixture: Fixture, sessionId?: string) {
  const { ledger } = await sessionSnapshot(page);
  const initial = fixture.storage.snapshot.ledger;
  const count = fixture.expected.newLedgerEntriesAfterFinalizationAndReopen ?? 1;
  expect(ledger).toHaveLength(initial.length + count);
  expect(ledger.slice(0, initial.length)).toEqual(initial);
  if (count > 0) {
    expect(ledger.at(-1)).toMatchObject({
      source: 'session', workoutId: selectedWorkout(fixture).id, sessionId,
      date: fixture.clock.initialLocalDate, durationMs: fixture.expected.summary!.activeMs,
    });
  }
}

export async function expectTodayExercise(page: Page, fixture: Fixture, exerciseMs: number) {
  await expectScreen(page, 'Today');
  const minutes = (exerciseMs / 60_000).toLocaleString('en-US', { maximumFractionDigits: 2 });
  await expectRing(page, 'Exercise', `${minutes} / ${fixture.storage.snapshot.targets.exercise} min`);
}

export async function expectOtherTotals(page: Page, fixture: Fixture) {
  const { steps, activeCalories, standHours, heartRateBpm, sleepHours } = fixture.startingTotals;
  const { move, stand } = fixture.storage.snapshot.targets;
  await expectMetric(page, 'Steps', steps!.toLocaleString('en-US'));
  await expectMetric(page, 'Active calories', `${activeCalories} kcal`);
  await expectRing(page, 'Move', `${activeCalories} / ${move} kcal`);
  await expectRing(page, 'Stand', `${standHours} / ${stand} hr`);
  await expectMetric(page, 'Heart rate', `${heartRateBpm} bpm`);
  await expectMetric(page, 'Sleep', `${sleepHours} hr`);
}

export async function visitScreen(page: Page, name: string) {
  await activityLink(page, name).click();
  await expectScreen(page, name);
}

export async function changeVisibility(page: Page, hidden: boolean) {
  await page.evaluate((hidden) => {
    if (hidden) {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    } else {
      Reflect.deleteProperty(document, 'hidden');
      Reflect.deleteProperty(document, 'visibilityState');
    }
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}
