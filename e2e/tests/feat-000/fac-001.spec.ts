import { expect, test } from '@playwright/test';
import { loadShellSeed } from '../../support/foundation-seed';

test('Browser history and theme changes preserve the selected Activity screen', {
  tag: ['@FEAT-000', '@FAC-001'],
}, async ({ page }) => {
  const seed = loadShellSeed('FAC-001');
  const activity = page.getByRole('navigation', { name: 'Activity', exact: true });
  const main = page.getByRole('main');
  const darkTheme = page.getByRole('button', { name: 'Dark theme', exact: true });

  async function expectSelectedScreen(name: string) {
    await expect(activity.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(main.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible();
  }

  async function expectTheme(theme: 'light' | 'dark') {
    await expect(darkTheme).toHaveAttribute('aria-pressed', String(theme === 'dark'));
    await expect(main).toHaveCSS('color-scheme', theme);
  }

  await test.step('Given the Activity shell opens in the light theme with no screen in the browser address fragment', async () => {
    await page.goto(`/${seed.initialHash}`);
    await expect(page).toHaveURL((url) => url.hash === '');
    await expectTheme(seed.initialTheme);
  });
  await test.step('And Today is the selected Activity screen', async () => {
    await expectSelectedScreen('Today');
  });
  await test.step('When I open Workouts from Activity navigation', async () => {
    await activity.getByRole('link', { name: 'Workouts', exact: true }).click();
  });
  await test.step('Then the browser address fragment points to Workouts', async () => {
    await expect(page).toHaveURL((url) => url.hash === '#/workouts');
  });
  await test.step('And Workouts is the selected Activity screen', async () => {
    await expectSelectedScreen('Workouts');
  });
  await test.step('When I go back in the browser', async () => {
    await page.goBack();
  });
  await test.step('Then the browser address has no screen fragment', async () => {
    await expect(page).toHaveURL((url) => url.hash === '');
  });
  await test.step('And Today is the selected Activity screen', async () => {
    await expectSelectedScreen('Today');
  });
  await test.step('When I go forward in the browser', async () => {
    await page.goForward();
  });
  await test.step('Then the browser address fragment points to Workouts', async () => {
    await expect(page).toHaveURL((url) => url.hash === '#/workouts');
  });
  const workoutsAddress = await test.step('And Workouts is the selected Activity screen', async () => {
    await expectSelectedScreen('Workouts');
    return page.url();
  });
  await test.step('When I turn on Dark theme', async () => {
    await darkTheme.click();
  });
  await test.step('Then the Activity shell uses the dark theme', async () => {
    await expectTheme('dark');
  });
  await test.step('And Workouts remains selected at the same browser address', async () => {
    await expect(page).toHaveURL(workoutsAddress);
    await expectSelectedScreen('Workouts');
  });
  await test.step('When I turn off Dark theme', async () => {
    await darkTheme.click();
  });
  await test.step('Then the Activity shell uses the light theme', async () => {
    await expectTheme('light');
  });
  await test.step('And Workouts remains selected at the same browser address', async () => {
    await expect(page).toHaveURL(workoutsAddress);
    await expectSelectedScreen('Workouts');
  });
});
