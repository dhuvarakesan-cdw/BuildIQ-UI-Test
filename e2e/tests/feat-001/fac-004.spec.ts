import { expect, test } from '@playwright/test';
import { expectScreen, reopen, savedBytes, timezoneId } from '../../support/browser-local';
import {
  dailyFixture, expectMetric, expectMetricDate, expectRecordedActivityUnchanged, expectRing, fillGoals,
  goalEdit, goalsDialog, openToday,
} from '../../support/daily-activity';

test.use({ timezoneId, reducedMotion: 'reduce' });

test('Saved goals change ring progress without changing activity and survive reopening', { tag: ['@FEAT-001', '@FAC-004'] }, async ({ page }) => {
  const fixture = dailyFixture('FAC-004');
  let today = page;

  async function expectUpdatedRings() {
    await expectRing(today, 'Move', '216 / 216 kcal');
    await expectRing(today, 'Exercise', '27 / 24 min');
    await expectRing(today, 'Stand', '6 / 9 hr');
  }

  async function expectSameActivityAndMetGoals() {
    await expect(today.getByText('2 of 3 available goals met', { exact: true })).toBeVisible();
    await expectMetric(today, 'Steps', '3,827');
    await expectMetric(today, 'Active calories', '216 kcal');
    await expectMetric(today, 'Heart rate', '71 bpm');
    await expectMetric(today, 'Sleep', '7.4 hr');
    await expectRecordedActivityUnchanged(today, fixture);
  }

  await test.step('Given Today is open on September 8, 2031 and browser storage is available', async () => {
    await openToday(today, fixture);
    await expectMetricDate(today, 'Sep 8');
    expect(await savedBytes(today)).not.toBeNull();
  });
  await test.step('And my rings show 216 of 432 kcal for Move, 27 of 54 minutes for Exercise, and 6 of 12 hours for Stand', async () => {
    await expectRing(today, 'Move', '216 / 432 kcal');
    await expectRing(today, 'Exercise', '27 / 54 min');
    await expectRing(today, 'Stand', '6 / 12 hr');
  });
  await test.step('And none of the three goals are met', async () => {
    await expect(today.getByText('0 of 3 available goals met', { exact: true })).toBeVisible();
  });
  await test.step('When I open "Edit daily goals", set Move to 216 kcal, Exercise to 24 minutes, and Stand to 9 hours, and choose "Save goals"', async () => {
    await today.getByRole('button', { name: 'Edit daily goals', exact: true }).click();
    await fillGoals(goalsDialog(today), goalEdit(fixture));
  });
  await test.step('Then the rings show 216 of 216 kcal for Move, 27 of 24 minutes for Exercise, and 6 of 9 hours for Stand', expectUpdatedRings);
  await test.step('And two of the three goals are met, with no change to the recorded activity', expectSameActivityAndMetGoals);
  await test.step('When I reopen Today in the same browser on September 8', async () => {
    today = await reopen(today, fixture.clock.reopenLocalDate!);
  });
  await test.step('Then the changed goals, the same activity totals, and two goals met are still shown', async () => {
    await expectScreen(today, 'Today');
    await expectMetricDate(today, 'Sep 8');
    await expectUpdatedRings();
    await expectSameActivityAndMetGoals();
  });
});
