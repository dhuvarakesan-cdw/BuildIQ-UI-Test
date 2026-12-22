import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { prepareStorage, setLocalDay } from './browser-local';

type Fixture = {
  clock: { initialLocalDate: string };
  storage: { snapshot: object };
  actions?: {
    type: 'append-manual-activity';
    activity: { activityType: string; durationMinutes: number; steps: number; activeCalories: number };
  }[];
};

const seed: { scenarios: Record<string, string[]>; fixtures: Record<string, Fixture> } = JSON.parse(
  readFileSync(resolve(__dirname, '../fixtures/feat-004-progress.seed.json'), 'utf8'),
);

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
export const progressMetrics = [
  { title: 'Steps', unit: 'steps' },
  { title: 'Exercise minutes', unit: 'min' },
  { title: 'Active calories', unit: 'kcal' },
] as const;

export function progressFixture(criterion: string) {
  const keys = seed.scenarios[criterion];
  const fixture = keys?.length === 1 && seed.fixtures[keys[0]];
  if (!fixture) throw new Error(`Expected one Progress fixture for ${criterion}`);
  return fixture;
}

export async function seedProgress(page: Page, fixture: Fixture) {
  await setLocalDay(page, fixture.clock.initialLocalDate);
  await prepareStorage(page, { snapshotBytes: JSON.stringify(fixture.storage.snapshot) });
}

export function progressHeading(page: Page) {
  return page.getByRole('heading', { name: 'Progress', exact: true, level: 1 });
}

export function periodTab(page: Page, name: 'Week' | 'Month') {
  return page.getByRole('tab', { name, exact: true });
}

export function titledCard(page: Page, title: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
}

export function chart(page: Page, title: string) {
  return page.getByRole('group', { name: `${title} chart`, exact: true });
}

function displayDate(day: string) {
  return dateFormat.format(new Date(`${day}T00:00:00Z`));
}

function datePrefix(day: string) {
  return new RegExp(`^${displayDate(day)} · `);
}

export function dayButton(group: Locator, day: string) {
  return group.getByRole('button', { name: datePrefix(day) });
}

export async function expectDayWindow(group: Locator, first: string, count: number, unit: string) {
  const dates = group.getByRole('button');
  await expect(dates).toHaveCount(count);
  const day = new Date(`${first}T00:00:00Z`);
  const readings = [];
  for (let index = 0; index < count; index += 1) {
    const dateAndUnit = new RegExp(`^${dateFormat.format(day)} · .+ ${unit}$`);
    const datum = dates.nth(index);
    await expect(datum).toHaveAccessibleName(dateAndUnit);
    readings.push(await datum.getAttribute('aria-label'));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return readings;
}

export function expectChartWindow(page: Page, first: string, count: number) {
  return Promise.all(progressMetrics.map(({ title, unit }) => expectDayWindow(chart(page, title), first, count, unit)));
}

export async function expectDateExcluded(page: Page, day: string) {
  for (const { title } of progressMetrics) {
    const group = chart(page, title);
    await expect(group).toBeVisible();
    await expect(dayButton(group, day)).toHaveCount(0);
  }
}

export function expectChartValue(page: Page, title: string, day: string, reading: string) {
  const datum = dayButton(chart(page, title), day);
  return expect(datum).toHaveAccessibleName(`${displayDate(day)} · ${reading}`);
}

export async function expectChartValues(page: Page, day: string, readings: [string, string, string]) {
  for (const [index, { title }] of progressMetrics.entries()) {
    await expectChartValue(page, title, day, readings[index]);
  }
}
