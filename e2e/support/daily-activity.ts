import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { prepareStorage, savedBytes, setLocalDay } from './browser-local';

type Goals = Record<'move' | 'exercise' | 'stand', number | string>;
type Activity = {
  activityType: string;
  durationMinutes: number | string;
  steps?: number;
  activeCalories?: number;
};
type Snapshot = {
  sampleRows: Array<{ date: string; exerciseMs: number; activeCalories: number }>;
  ledger: Array<{ date: string; source: string; activityType?: string; durationMs: number }>;
  targets: Goals;
};
type Action = { type: 'append-manual-activity'; activity: Activity } | { type: 'set-targets'; targets: Goals };
type Fixture = {
  clock: { initialLocalDate: string; reopenLocalDate?: string };
  storage: { snapshot: Snapshot };
  actions?: Action[];
};
type Seed = { scenarios: Record<string, string[]>; fixtures: Record<string, Fixture> };

const seed: Seed = JSON.parse(readFileSync(
  resolve(__dirname, '../fixtures/feat-001-today-and-daily-activity.seed.json'), 'utf8',
));

export function dailyFixture(criterion: string) {
  const keys = seed.scenarios[criterion];
  const fixture = keys?.length === 1 && seed.fixtures[keys[0]];
  if (!fixture) throw new Error(`Expected one daily activity fixture for ${criterion}`);
  return fixture;
}

export function manualActivity(fixture: Fixture, index = 0) {
  const action = fixture.actions?.filter((entry) => entry.type === 'append-manual-activity')[index];
  if (!action) throw new Error(`Missing manual activity action ${index}`);
  return action.activity;
}

export function goalEdit(fixture: Fixture) {
  const action = fixture.actions?.find((entry) => entry.type === 'set-targets');
  if (!action) throw new Error('Missing goal edit action');
  return action.targets;
}

export async function seedToday(page: Page, fixture: Fixture) {
  await setLocalDay(page, fixture.clock.initialLocalDate);
  await prepareStorage(page, { snapshotBytes: JSON.stringify(fixture.storage.snapshot) });
}

export async function openToday(page: Page, fixture: Fixture) {
  await seedToday(page, fixture);
  await page.goto('/#/today');
  await expect(page.getByRole('heading', { name: 'Today', exact: true, level: 1 })).toBeVisible();
}

export function expectRing(page: Page, name: string, value: string) {
  return expect(page.getByRole('term').filter({ hasText: new RegExp(`^${name}$`) })
    .locator('..').getByRole('definition')).toHaveText(value);
}

export function expectMetric(page: Page, name: string, value: string) {
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
  const exactValue = new RegExp(`^${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
  return expect(card.getByText(exactValue)).toBeVisible();
}

export function expectMetricDate(page: Page, date: string) {
  return expect(page.getByRole('heading', { name: 'Daily metrics', exact: true })
    .locator('..').getByText(date, { exact: true })).toBeVisible();
}

export function weeklyChart(page: Page) {
  return page.getByRole('group', { name: 'Active calories chart', exact: true });
}

export async function expectWeeklyValue(page: Page, date: string, calories: number) {
  const value = `${date} · ${calories} kcal`;
  await weeklyChart(page).getByRole('img', { name: new RegExp(`^${date} ·`) }).hover();
  await expect(page.getByText(value, { exact: true })).toBeVisible();
}

export const activityLabels = {
  activityType: 'Activity type',
  durationMinutes: 'Duration (min)',
  steps: 'Steps (optional)',
  activeCalories: 'Active calories (kcal, optional)',
};

export const goalLabels = { move: 'Move (kcal)', exercise: 'Exercise (min)', stand: 'Stand (hr)' };

export function activityDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Log Activity', exact: true });
}

export function goalsDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Edit Daily Goals', exact: true });
}

export async function fillActivity(dialog: Locator, activity: Activity) {
  await dialog.getByLabel(activityLabels.activityType).selectOption(activity.activityType);
  await dialog.getByLabel(activityLabels.durationMinutes).fill(String(activity.durationMinutes));
  await dialog.getByLabel(activityLabels.steps).fill(String(activity.steps ?? ''));
  await dialog.getByLabel(activityLabels.activeCalories).fill(String(activity.activeCalories ?? ''));
}

export async function saveActivity(dialog: Locator, activity: Activity) {
  await fillActivity(dialog, activity);
  await dialog.getByRole('button', { name: 'Save activity', exact: true }).click();
}

export async function fillGoals(dialog: Locator, goals: Goals) {
  for (const [key, label] of Object.entries(goalLabels)) {
    await dialog.getByLabel(label).fill(String(goals[key as keyof Goals]));
  }
  await dialog.getByRole('button', { name: 'Save goals', exact: true }).click();
}

export async function expectInvalidFields(dialog: Locator, labels: string[]) {
  await expect(dialog).toBeVisible();
  for (const label of labels) {
    const field = dialog.getByLabel(label);
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(/\S/);
  }
}

export async function expectRecordedActivityUnchanged(page: Page, fixture: Fixture) {
  const { sampleRows, ledger } = fixture.storage.snapshot;
  await expect.poll(async () => {
    const bytes = await savedBytes(page);
    return bytes ? JSON.parse(bytes) : null;
  }).toMatchObject({ sampleRows, ledger });
}
