import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { activityLink, expectScreen, prepareStorage, setLocalDay } from './browser-local';
import { activityDialog, saveActivity } from './daily-activity';

type Badge = {
  title: string;
  details: string;
  rule: { threshold: number; unit: string } | null;
};
type Fixture = {
  clock: { initialLocalDate: string; reopenLocalDate?: string };
  badgeDefinitions: Badge[];
  storage: { snapshot: object };
  actions?: Array<{
    type: 'append-manual-activity';
    entry: { activityType: string; durationMs: number; steps?: number; activeCalories?: number };
  }>;
};
type Seed = { scenarios: Record<string, string[]>; fixtures: Record<string, Fixture> };

const seed: Seed = JSON.parse(readFileSync(
  resolve(__dirname, '../fixtures/feat-005-achievements.seed.json'), 'utf8',
));

export function achievementsFixture(criterion: string) {
  const records = seed.scenarios[criterion];
  const fixture = records?.length === 1 && seed.fixtures[records[0]];
  if (!fixture) throw new Error(`Expected one achievements fixture for ${criterion}`);
  return fixture;
}

export function badgeDefinition(fixture: Fixture, title: string) {
  const badge = fixture.badgeDefinitions.find((definition) => definition.title === title);
  if (!badge) throw new Error(`Missing badge definition for ${title}`);
  return badge;
}

export async function seedAchievements(page: Page, fixture: Fixture) {
  await setLocalDay(page, fixture.clock.initialLocalDate);
  await prepareStorage(page, { snapshotBytes: JSON.stringify(fixture.storage.snapshot) });
}

export async function openAchievements(page: Page) {
  await activityLink(page, 'Achievements').click();
  await expectScreen(page, 'Achievements');
}

export function badgeCard(page: Page, title: string) {
  return page.getByRole('main').getByRole('button').filter({
    has: page.getByText(title, { exact: true }),
  });
}

export function badgeStatus(page: Page, title: string, status: string) {
  return badgeCard(page, title).getByText(status, { exact: true });
}

export function nextBadge(page: Page, title: string) {
  return page.getByRole('article').filter({ has: page.getByText('Next badge', { exact: true }) })
    .getByRole('heading', { name: title, exact: true });
}

export function exerciseProgress(page: Page, badge: Badge, minutes: number) {
  if (badge.rule?.unit !== 'milliseconds') throw new Error(`Expected an exercise rule for ${badge.title}`);
  return expect(page.getByRole('progressbar', { name: `Progress toward ${badge.title}`, exact: true }))
    .toHaveAttribute('aria-valuetext', `${minutes} / ${badge.rule.threshold / 60_000} min of your own exercise`);
}

export async function logSeededActivity(page: Page, fixture: Fixture, index: number) {
  const action = fixture.actions?.[index];
  if (action?.type !== 'append-manual-activity') throw new Error(`Missing manual activity action ${index}`);
  const { activityType, durationMs, steps, activeCalories } = action.entry;
  await activityLink(page, 'Today').click();
  await page.getByRole('button', { name: 'Log activity', exact: true }).click();
  const dialog = activityDialog(page);
  await saveActivity(dialog, { activityType, durationMinutes: durationMs / 60_000, steps, activeCalories });
  await expect(dialog).toBeHidden();
}
