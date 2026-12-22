import { expect, test } from '@playwright/test';
import {
  achievementsFixture, badgeDefinition, badgeStatus, exerciseProgress, logSeededActivity, nextBadge,
  openAchievements, seedAchievements,
} from '../../support/achievements';
import { savedSnapshot, timezoneId } from '../../support/browser-local';

test.use({ timezoneId });

test('Only my own activity advances the next badge and earns it at the threshold', {
  tag: ['@FEAT-005', '@FAC-002'],
}, async ({ page }) => {
  const fixture = achievementsFixture('FAC-002');
  const badge = badgeDefinition(fixture, 'Ridgeline Routine');
  const followingBadge = badgeDefinition(fixture, 'Boardwalk Steps');

  await test.step('Given "Ridgeline Routine" requires 27 minutes of my own exercise', async () => {
    await seedAchievements(page, fixture);
  });
  await test.step('And my history contains 34 minutes of sample exercise and no activity I recorded', async () => {
    await page.goto('/#/today');
    expect(await savedSnapshot(page)).toMatchObject(fixture.storage.snapshot);
  });
  await test.step('When I open Achievements', async () => {
    await openAchievements(page);
  });
  await test.step('Then "Ridgeline Routine" is the next badge, with 0 of 27 minutes of my own exercise, and is "Locked"', async () => {
    await expect(nextBadge(page, badge.title)).toBeVisible();
    await exerciseProgress(page, badge, 0);
    await expect(badgeStatus(page, badge.title, 'Locked')).toBeVisible();
  });
  await test.step('When I log 16 minutes of walking and return to Achievements', async () => {
    await logSeededActivity(page, fixture, 0);
    await openAchievements(page);
  });
  await test.step('Then "Ridgeline Routine" shows 16 of 27 minutes of my own exercise and is still "Locked"', async () => {
    await exerciseProgress(page, badge, 16);
    await expect(badgeStatus(page, badge.title, 'Locked')).toBeVisible();
  });
  await test.step('When I log another 11 minutes of walking and return to Achievements', async () => {
    await logSeededActivity(page, fixture, 1);
    await openAchievements(page);
  });
  await test.step('Then "Ridgeline Routine" is "Earned" on the badge wall', async () => {
    await expect(badgeStatus(page, badge.title, 'Earned')).toBeVisible();
  });
  await test.step('And "Boardwalk Steps" is the next badge', async () => {
    await expect(nextBadge(page, followingBadge.title)).toBeVisible();
  });
});
