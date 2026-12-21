import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';

type Theme = 'dark' | 'light';
type Targets = { move: number; exercise: number; stand: number };
type ManualEntry = {
  id: string; source: 'manual'; date: string; activityType: string; durationMs: number;
  steps?: number; activeCalories?: number;
};
type Action =
  | { type: 'set-theme'; theme: Theme }
  | { type: 'set-targets'; targets: Targets }
  | { type: 'append-manual-activity'; entry: ManualEntry };
type Snapshot = {
  version: number;
  sampleAnchor: string;
  sampleRows: Array<{ source: 'sample'; date: string }>;
  ledger: ManualEntry[];
  targets: Targets;
  theme: Theme;
  earnedBadgeIds: string[];
  checkpoint: {
    sessionId: string; workoutId: string; exerciseIndex: number; remainingMs: number; activeMs: number;
  } | null;
};
type StorageSeed = {
  snapshot?: Snapshot | null;
  snapshotBytes?: string;
  accessError?: string;
  writeError?: string;
};
type Fixture = {
  clock: { initialLocalDate: string; reopenLocalDate?: string };
  storage: StorageSeed;
  actions?: Action[];
};
type Seed = { scenarios: Record<string, string[]>; fixtures: Record<string, Fixture> };

const seed: Seed = JSON.parse(readFileSync(
  resolve(__dirname, '../fixtures/feat-006-browser-local-experience.seed.json'), 'utf8',
));
const snapshotKey = 'pulse.snapshot';
const storeModule = '/src/store/appStore.js';
export const timezoneId = 'America/New_York';

export function fixtureFor(criterion: string, record: string): Fixture {
  if (!seed.scenarios[criterion]?.includes(record) || !seed.fixtures[record]) {
    throw new Error(`Missing fixture ${record} for ${criterion}`);
  }
  return seed.fixtures[record];
}

export function seedBytes(storage: StorageSeed) {
  return storage.snapshotBytes ?? (storage.snapshot ? JSON.stringify(storage.snapshot) : null);
}

export async function prepareStorage(page: Page, storage: StorageSeed) {
  const bytes = seedBytes(storage);
  if (bytes === null && !storage.accessError && !storage.writeError) return;
  await page.addInitScript(({ key, bytes, accessError, writeError }) => {
    if (!/^https?:$/.test(location.protocol) || window !== window.top) return;
    const nativeSetItem = Storage.prototype.setItem;
    const marker = 'pulse.e2e.seed-installed';
    if (bytes !== null && sessionStorage.getItem(marker) === null) {
      nativeSetItem.call(localStorage, key, bytes);
      nativeSetItem.call(sessionStorage, marker, 'true');
    }
    if (accessError) {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() { throw new DOMException('Site storage is blocked', accessError); },
      });
    } else if (writeError) {
      const siteStorage = localStorage;
      Storage.prototype.setItem = function (this: Storage, itemKey: string, value: string) {
        if (this === siteStorage && itemKey === key) {
          throw new DOMException('Site storage is full', writeError);
        }
        return nativeSetItem.call(this, itemKey, value);
      };
    }
  }, { key: snapshotKey, bytes, accessError: storage.accessError, writeError: storage.writeError });
}

export async function setLocalDay(page: Page, date: string) {
  await page.clock.setFixedTime(new Date(`${date}T22:30:00-04:00`));
}

export async function reopen(page: Page, localDate: string) {
  const address = page.url();
  const context = page.context();
  await page.close();
  const reopened = await context.newPage();
  await setLocalDay(reopened, localDate);
  await reopened.goto(address);
  return reopened;
}

export function savedBytes(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), snapshotKey);
}

export async function savedSnapshot(page: Page): Promise<Snapshot> {
  const bytes = await savedBytes(page);
  expect(bytes, 'Pulse snapshot in site storage').not.toBeNull();
  return JSON.parse(bytes!);
}

export function storeState(page: Page): Promise<{
  snapshot: Snapshot; sessionStatus: 'paused' | 'running' | null;
}> {
  return page.evaluate(async (modulePath) => {
    const { appStore } = await import(modulePath);
    return appStore.getState();
  }, storeModule);
}

export function dispatch(page: Page, action: Action) {
  return page.evaluate(async ({ modulePath, action }) => {
    const { appStore } = await import(modulePath);
    return appStore.dispatch(action);
  }, { modulePath: storeModule, action });
}

export function activityLink(page: Page, screen: string) {
  return page.getByRole('navigation', { name: 'Activity', exact: true })
    .getByRole('link', { name: screen, exact: true });
}

export async function expectScreen(page: Page, screen: string) {
  await expect(activityLink(page, screen)).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('main').getByRole('heading', { name: screen, exact: true, level: 1 })).toBeVisible();
}

export function themeControl(page: Page) {
  return page.getByRole('button', { name: 'Dark theme', exact: true });
}

export async function expectTheme(page: Page, theme: Theme) {
  await expect(themeControl(page)).toHaveAttribute('aria-pressed', String(theme === 'dark'));
  await expect(page.getByRole('banner')).toHaveCSS('color-scheme', theme);
  await expect(page.getByRole('main')).toHaveCSS('color-scheme', theme);
}

export async function switchTheme(page: Page, theme: Theme) {
  await expect(themeControl(page)).toHaveAttribute('aria-pressed', String(theme !== 'dark'));
  await themeControl(page).click();
}

export function warning(page: Page, text: RegExp) {
  return page.getByRole('main').getByRole('status').getByText(text);
}

export async function expectPausedCheckpoint(page: Page, checkpoint: Snapshot['checkpoint']) {
  expect(checkpoint).not.toBeNull();
  const current = await storeState(page);
  expect(current.sessionStatus).toBe('paused');
  expect(current.snapshot.checkpoint).toEqual(checkpoint);
}
