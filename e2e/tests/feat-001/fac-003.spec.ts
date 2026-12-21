import { expect, test } from '@playwright/test';
import { savedBytes, timezoneId } from '../../support/browser-local';
import {
  activityDialog, activityLabels, dailyFixture, expectInvalidFields, expectMetric, expectMetricDate,
  expectRing, expectWeeklyValue, fillActivity, fillGoals, goalEdit, goalLabels, goalsDialog, manualActivity, openToday,
} from '../../support/daily-activity';

test.use({ timezoneId, reducedMotion: 'reduce' });

test('Invalid activity and goal edits identify the fields to correct and do not save', { tag: ['@FEAT-001', '@FAC-003'] }, async ({ page }) => {
  const fixture = dailyFixture('FAC-003');
  const log = activityDialog(page);
  const goals = goalsDialog(page);
  let originalBytes: string | null;

  async function expectTotalsAndGoals() {
    await expectRing(page, 'Move', '147 / 294 kcal');
    await expectRing(page, 'Exercise', '16 / 32 min');
    await expectRing(page, 'Stand', '3 / 9 hr');
    await expectMetric(page, 'Active calories', '147 kcal');
    await expectMetric(page, 'Steps', '1,731');
  }

  await test.step('Given Today is open on August 19, 2031 with 147 active kcal, 16 exercise minutes, 3 stand hours, and 1,731 steps', async () => {
    await openToday(page, fixture);
    await expectMetricDate(page, 'Aug 19');
    originalBytes = await savedBytes(page);
    expect(originalBytes).not.toBeNull();
  });
  await test.step('And my daily goals are 294 kcal for Move, 32 minutes for Exercise, and 9 hours for Stand', expectTotalsAndGoals);
  await test.step('When I open "Log activity", leave Activity type and Duration blank, and enter negative 8 Steps and negative 6 Active calories', async () => {
    await page.getByRole('button', { name: 'Log activity', exact: true }).click();
    await fillActivity(log, manualActivity(fixture));
  });
  await test.step('And I choose "Save activity"', async () => {
    await log.getByRole('button', { name: 'Save activity', exact: true }).click();
  });
  await test.step('Then "Log Activity" stays open and identifies Activity type, Duration, Steps, and Active calories as fields to correct', async () => {
    await expectInvalidFields(log, Object.values(activityLabels));
    expect(await savedBytes(page)).toBe(originalBytes);
  });
  await test.step('When I choose "Cancel"', async () => {
    await log.getByRole('button', { name: 'Cancel', exact: true }).click();
  });
  await test.step("Then Today's totals and daily goals are unchanged, and Weekly activity still shows 147 active kcal for August 19", async () => {
    await expect(log).toBeHidden();
    await expectTotalsAndGoals();
    await expectWeeklyValue(page, 'Aug 19, 2031', 147);
    expect(await savedBytes(page)).toBe(originalBytes);
  });
  await test.step('When I open "Edit daily goals", clear Move, enter 0 for Exercise and negative 2 for Stand, and choose "Save goals"', async () => {
    await page.getByRole('button', { name: 'Edit daily goals', exact: true }).click();
    await fillGoals(goals, goalEdit(fixture));
  });
  await test.step('Then "Edit Daily Goals" stays open and identifies Move, Exercise, and Stand as fields to correct', async () => {
    await expectInvalidFields(goals, Object.values(goalLabels));
    expect(await savedBytes(page)).toBe(originalBytes);
  });
  await test.step('When I choose "Cancel"', async () => {
    await goals.getByRole('button', { name: 'Cancel', exact: true }).click();
  });
  await test.step("Then Today's totals and daily goals are still unchanged", async () => {
    await expect(goals).toBeHidden();
    await expectTotalsAndGoals();
    expect(await savedBytes(page)).toBe(originalBytes);
  });
});
