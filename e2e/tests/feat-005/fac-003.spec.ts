import { expect, test } from '@playwright/test';
import {
  achievementsFixture, badgeDefinition, badgeStatus, logSeededActivity, openAchievements, seedAchievements,
} from '../../support/achievements';
import { expectScreen, savedSnapshot, setLocalDay, timezoneId } from '../../support/browser-local';

test.use({ timezoneId });

test('An earned badge survives a reload without another unlock notice', {
  tag: ['@FEAT-005', '@FAC-003'],
}, async ({ page }) => {
  const fixture = achievementsFixture('FAC-003');
  const badge = badgeDefinition(fixture, 'Canal Circuit');
  const notices = page.getByRole('status', { name: 'Badge unlocks', exact: true });

  await test.step('Given browser storage is available and I have recorded 35 of the 43 minutes needed to earn "Canal Circuit"', async () => {
    await seedAchievements(page, fixture);
    await page.goto('/#/achievements');
    expect(await savedSnapshot(page)).toMatchObject(fixture.storage.snapshot);
  });
  await test.step('And "Canal Circuit" is "Locked" on the badge wall', async () => {
    await expect(badgeStatus(page, badge.title, 'Locked')).toBeVisible();
  });
  await test.step('When I log 8 minutes of walking', async () => {
    await logSeededActivity(page, fixture, 0);
  });
  await test.step('Then I see "Badge unlocked: Canal Circuit"', async () => {
    await expect(notices.getByText('Badge unlocked: Canal Circuit', { exact: true })).toBeVisible();
  });
  await test.step('When I return to Achievements and reload the page', async () => {
    await openAchievements(page);
    if (fixture.clock.reopenLocalDate) await setLocalDay(page, fixture.clock.reopenLocalDate);
    await page.reload();
    await expectScreen(page, 'Achievements');
  });
  await test.step('Then "Canal Circuit" is still "Earned" on the badge wall', async () => {
    await expect(badgeStatus(page, badge.title, 'Earned')).toBeVisible();
  });
  await test.step('And no new badge unlock notice appears', async () => {
    await expect(notices.getByText(/^Badges? unlocked:/)).toBeHidden();
  });
});
