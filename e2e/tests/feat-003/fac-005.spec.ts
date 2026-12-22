import { expect, test } from '@playwright/test';
import { expectScreen } from '../../support/browser-local';
import { exactName, liveFixture, seedSession, sessionButton, timezoneId } from '../../support/live-session';

test.use({ timezoneId });

test('Browse workouts when there is no session to resume', { tag: ['@FEAT-003', '@FAC-005'] }, async ({ page }) => {
  await test.step('Given there is no recoverable workout in this browser', async () => {
    await seedSession(page, liveFixture('FAC-005', 'no-recoverable-session'));
  });
  await test.step('When I open Live Session', async () => {
    await page.goto('/#/live-session');
  });
  await test.step('Then I see No workout in progress', async () => {
    await expect(page.getByRole('heading', exactName('No workout in progress'))).toBeVisible();
  });
  await test.step('When I choose Browse workouts', async () => {
    await sessionButton(page, 'Browse workouts').click();
  });
  await test.step('Then Workouts opens', async () => {
    await expectScreen(page, 'Workouts');
  });
});
