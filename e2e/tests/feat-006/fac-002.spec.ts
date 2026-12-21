import { expect, test } from '@playwright/test';
import {
  activityLink, expectScreen, expectTheme, fixtureFor, prepareStorage, savedBytes, seedBytes,
  setLocalDay, switchTheme, timezoneId, warning,
} from '../../support/browser-local';

test.use({ timezoneId });

test('Blocked storage keeps the theme change on the current page', {
  tag: ['@FEAT-006', '@FAC-002'],
}, async ({ page }) => {
  const seed = fixtureFor('FAC-002', 'blocked-storage');
  const theme = seed.actions!.find((action) => action.type === 'set-theme')!.theme;
  const storageWarning = warning(page, /changes are only kept on this page/i);

  await test.step('Given the browser blocks Pulse from accessing site storage', async () => {
    await setLocalDay(page, seed.clock.initialLocalDate);
    await prepareStorage(page, seed.storage);
  });
  await test.step('When I open Pulse and switch to the dark theme', async () => {
    await page.goto('/');
    await switchTheme(page, theme);
  });
  await test.step('Then Pulse uses the dark theme and warns that changes are only kept on this page', async () => {
    await expectTheme(page, theme);
    await expect(storageWarning).toBeVisible();
  });
  await test.step('When I open Workouts from Activity navigation', async () => {
    await activityLink(page, 'Workouts').click();
  });
  await test.step('Then Workouts opens in the dark theme and the storage warning remains visible', async () => {
    await expectScreen(page, 'Workouts');
    await expectTheme(page, theme);
    await expect(storageWarning).toBeVisible();
  });
});

test('Full storage keeps a theme change on the current page without replacing the saved choice', {
  tag: ['@FEAT-006', '@FAC-002'],
}, async ({ page }) => {
  const seed = fixtureFor('FAC-002', 'full-storage');
  const theme = seed.actions!.find((action) => action.type === 'set-theme')!.theme;
  const saveWarning = warning(page, /may not survive a reload/i);

  await test.step('Given this browser has a saved light theme but its site storage cannot accept another save', async () => {
    await setLocalDay(page, seed.clock.initialLocalDate);
    await prepareStorage(page, seed.storage);
  });
  await test.step('When I open Pulse and switch to the dark theme', async () => {
    await page.goto('/');
    await expectTheme(page, seed.storage.snapshot!.theme);
    await switchTheme(page, theme);
  });
  await test.step('Then Pulse uses the dark theme and warns that changes may not survive a reload', async () => {
    await expectTheme(page, theme);
    await expect(saveWarning).toBeVisible();
  });
  await test.step('When I open Workouts from Activity navigation', async () => {
    await activityLink(page, 'Workouts').click();
  });
  await test.step('Then Workouts opens in the dark theme and the save warning remains visible', async () => {
    await expectScreen(page, 'Workouts');
    await expectTheme(page, theme);
    await expect(saveWarning).toBeVisible();
    expect(await savedBytes(page)).toBe(seedBytes(seed.storage));
  });
  await test.step('When I reload Pulse', async () => {
    await page.reload();
  });
  await test.step('Then the previously saved light theme is restored', async () => {
    await expectTheme(page, seed.storage.snapshot!.theme);
  });
});
