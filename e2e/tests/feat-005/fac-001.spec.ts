import { expect, test } from '@playwright/test';
import {
  achievementsFixture, badgeCard, badgeDefinition, badgeStatus, openAchievements, seedAchievements,
} from '../../support/achievements';
import { timezoneId } from '../../support/browser-local';

test.use({ timezoneId });

test("The badge wall distinguishes statuses and reveals the selected badge's details", {
  tag: ['@FEAT-005', '@FAC-001'],
}, async ({ page }) => {
  const fixture = achievementsFixture('FAC-001');
  const earned = badgeDefinition(fixture, 'Harbor Steps');
  const locked = badgeDefinition(fixture, 'Evening Circuit');
  const sample = badgeDefinition(fixture, 'Orchard Preview');

  await test.step('Given "Harbor Steps" is earned from my activity, "Evening Circuit" is not yet earned, and "Orchard Preview" is a sample badge', async () => {
    await seedAchievements(page, fixture);
    await page.goto('/#/today');
  });
  await test.step('When I open Achievements', async () => {
    await openAchievements(page);
  });
  await test.step('Then the badge wall labels "Harbor Steps" as "Earned"', async () => {
    await expect(badgeStatus(page, earned.title, 'Earned')).toBeVisible();
  });
  await test.step('And it labels "Evening Circuit" as "Locked" and "Orchard Preview" as "Sample unlocked"', async () => {
    await expect(badgeStatus(page, locked.title, 'Locked')).toBeVisible();
    await expect(badgeStatus(page, sample.title, 'Sample unlocked')).toBeVisible();
  });
  await test.step('When I choose "View badge details" for "Evening Circuit"', async () => {
    await badgeCard(page, locked.title).filter({ hasText: 'View badge details' }).click();
  });
  await test.step('Then I see "Record 31 minutes of your own exercise."', async () => {
    await expect(badgeCard(page, locked.title).getByText(locked.details, { exact: true })).toBeVisible();
  });
  await test.step('And the details for "Harbor Steps" and "Orchard Preview" remain hidden', async () => {
    await expect(badgeCard(page, earned.title).getByText(earned.details, { exact: true })).toBeHidden();
    await expect(badgeCard(page, sample.title).getByText(sample.details, { exact: true })).toBeHidden();
  });
  await test.step('When I choose "View badge details" for "Harbor Steps"', async () => {
    await badgeCard(page, earned.title).filter({ hasText: 'View badge details' }).click();
  });
  await test.step('Then I see "Record 1,777 steps through manual activity logs."', async () => {
    await expect(badgeCard(page, earned.title).getByText(earned.details, { exact: true })).toBeVisible();
  });
});
