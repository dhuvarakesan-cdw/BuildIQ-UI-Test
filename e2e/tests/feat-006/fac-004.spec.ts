import { expect, test } from '@playwright/test';
import {
  activityLink, expectPausedCheckpoint, expectScreen, expectTheme, fixtureFor, prepareStorage,
  setLocalDay, storeState, switchTheme, timezoneId,
} from '../../support/browser-local';

test.use({ timezoneId });

test('Changing the theme preserves the current screen, workout filters, and existing activity', {
  tag: ['@FEAT-006', '@FAC-004'],
}, async ({ page }) => {
  const seed = fixtureFor('FAC-004', 'saved-activity-and-paused-workout');
  const main = page.getByRole('main');
  const cardio = main.getByRole('button', { name: 'Cardio', exact: true });
  const beginner = main.getByRole('button', { name: 'Beginner', exact: true });
  const cards = main.getByRole('article');
  const resultNames = cards.getByRole('heading');

  async function expectTodayWithWalk() {
    await expectScreen(page, 'Today');
    await expectTheme(page, 'light');
    expect((await storeState(page)).snapshot.ledger).toEqual(seed.storage.snapshot!.ledger);
  }

  await test.step('Given this browser has a saved walk and the dark theme', async () => {
    await setLocalDay(page, seed.clock.initialLocalDate);
    await prepareStorage(page, seed.storage);
    await page.goto('/#/workouts');
    await expectTheme(page, 'dark');
  });
  const { address, results } = await test.step('And I am viewing Workouts filtered to Cardio and Beginner', async () => {
    await expectScreen(page, 'Workouts');
    await cardio.click();
    await beginner.click();
    await expect(cardio).toHaveAttribute('aria-pressed', 'true');
    await expect(beginner).toHaveAttribute('aria-pressed', 'true');
    await expect(resultNames.first()).toBeVisible();
    await expect(cards.filter({ hasNotText: /\bCardio\b/ })).toHaveCount(0);
    await expect(cards.filter({ hasNotText: /\bBeginner\b/ })).toHaveCount(0);
    return { address: page.url(), results: (await resultNames.allTextContents()).map((name) => name.trim()) };
  });
  await test.step('When I switch to the light theme', async () => {
    await switchTheme(page, 'light');
  });
  await test.step('Then the Activity shell and Workouts use the light theme', async () => {
    await expectScreen(page, 'Workouts');
    await expectTheme(page, 'light');
  });
  await test.step('And Workouts remains selected at the same browser address with both filters and the same results', async () => {
    await expectScreen(page, 'Workouts');
    await expect(page).toHaveURL(address);
    await expect(cardio).toHaveAttribute('aria-pressed', 'true');
    await expect(beginner).toHaveAttribute('aria-pressed', 'true');
    await expect(resultNames).toHaveText(results);
  });
  await test.step('When I open Today from Activity navigation', async () => {
    await activityLink(page, 'Today').click();
  });
  await test.step('Then Today uses the light theme and the saved walk is unchanged', expectTodayWithWalk);
  await test.step('When I reload Pulse', async () => {
    await page.reload();
  });
  await test.step('Then Today still uses the light theme and the saved walk is unchanged', expectTodayWithWalk);
});

test('Changing the theme preserves a paused workout on its current screen', {
  tag: ['@FEAT-006', '@FAC-004'],
}, async ({ page }) => {
  const seed = fixtureFor('FAC-004', 'saved-activity-and-paused-workout');
  const checkpoint = seed.storage.snapshot!.checkpoint!;
  const main = page.getByRole('main');

  async function expectPausedWorkout() {
    await expect(main.getByText('Paused', { exact: true })).toBeVisible();
    await expect(main.getByText(new RegExp(`^Exercise ${checkpoint.exerciseIndex + 1} of \\d+$`, 'i'))).toBeVisible();
    await expectPausedCheckpoint(page, checkpoint);
  }

  await test.step('Given this browser has saved the dark theme and an unfinished workout paused at the second exercise', async () => {
    await setLocalDay(page, seed.clock.initialLocalDate);
    await prepareStorage(page, seed.storage);
    await page.goto('/#/live-session');
    await expectTheme(page, 'dark');
  });
  const address = await test.step('And I am viewing the paused workout on Live Session', async () => {
    await expectScreen(page, 'Live Session');
    await expectPausedWorkout();
    return page.url();
  });
  await test.step('When I switch to the light theme', async () => {
    await switchTheme(page, 'light');
  });
  await test.step('Then the Activity shell and Live Session use the light theme', async () => {
    await expectScreen(page, 'Live Session');
    await expectTheme(page, 'light');
  });
  await test.step('And Live Session remains selected at the same browser address', async () => {
    await expectScreen(page, 'Live Session');
    await expect(page).toHaveURL(address);
  });
  await test.step('And the workout remains paused at the same exercise with the same remaining and active time', expectPausedWorkout);
  await test.step('When I reload Pulse', async () => {
    await page.reload();
  });
  await test.step('Then Live Session still uses the light theme and restores the same paused workout', async () => {
    await expectScreen(page, 'Live Session');
    await expectTheme(page, 'light');
    await expectPausedWorkout();
  });
});
