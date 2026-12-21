import { expect, test } from '@playwright/test';
import { reopen, timezoneId } from '../../support/browser-local';
import {
  activityDialog, dailyFixture, expectMetric, expectMetricDate, expectRing, expectWeeklyValue, manualActivity,
  openToday, saveActivity,
} from '../../support/daily-activity';

test.use({ timezoneId, reducedMotion: 'reduce' });

test('Logging after the local day changes adds to the new date without moving earlier activity', { tag: ['@FEAT-001', '@FAC-005'] }, async ({ page }) => {
  const fixture = dailyFixture('FAC-005');
  const { sampleRows, ledger, targets } = fixture.storage.snapshot;
  let today = page;

  await test.step('Given Today is open on September 30, 2031 with sample activity and a previously logged Cycling activity for that date', async () => {
    expect(sampleRows.some((row) => row.date === fixture.clock.initialLocalDate)).toBe(true);
    expect(ledger).toContainEqual(expect.objectContaining({
      date: fixture.clock.initialLocalDate, source: 'manual', activityType: 'cycle',
    }));
    await openToday(today, fixture);
  });
  await test.step('And Daily metrics shows September 30 with 2,974 steps and 191 active kcal', async () => {
    await expectMetricDate(today, 'Sep 30');
    await expectMetric(today, 'Steps', '2,974');
    await expectMetric(today, 'Active calories', '191 kcal');
  });
  await test.step('And Weekly activity shows 89 active kcal for September 29 and 191 active kcal for September 30', async () => {
    await expectWeeklyValue(today, 'Sep 29, 2031', 89);
    await expectWeeklyValue(today, 'Sep 30, 2031', 191);
  });
  await test.step('When I reopen Today in the same browser on October 1, 2031', async () => {
    today = await reopen(today, fixture.clock.reopenLocalDate!);
  });
  await test.step('Then Daily metrics shows October 1 with no recorded steps or active calories, and Exercise shows 0 minutes', async () => {
    await expectMetricDate(today, 'Oct 1');
    await expectMetric(today, 'Steps', '0');
    await expectMetric(today, 'Active calories', '0 kcal');
    await expectRing(today, 'Exercise', `0 / ${targets.exercise} min`);
  });
  await test.step('When I open "Log activity"', async () => {
    await today.getByRole('button', { name: 'Log activity', exact: true }).click();
  });
  await test.step('Then the dialog says the activity will be recorded for October 1, 2031', async () => {
    await expect(activityDialog(today).getByText(/Record activity for Oct 1, 2031\b/)).toBeVisible();
  });
  await test.step('When I save a 23-minute Walking activity with 1,117 steps and 63 active kcal', async () => {
    await saveActivity(activityDialog(today), manualActivity(fixture));
  });
  await test.step('Then October 1 shows 23 exercise minutes, 1,117 steps, and 63 active kcal', async () => {
    await expectMetricDate(today, 'Oct 1');
    await expectRing(today, 'Exercise', `23 / ${targets.exercise} min`);
    await expectMetric(today, 'Steps', '1,117');
    await expectMetric(today, 'Active calories', '63 kcal');
  });
  await test.step('And Weekly activity shows 63 active kcal for October 1, with September 29 still at 89 and September 30 still at 191 active kcal', async () => {
    await expectWeeklyValue(today, 'Oct 1, 2031', 63);
    await expectWeeklyValue(today, 'Sep 29, 2031', 89);
    await expectWeeklyValue(today, 'Sep 30, 2031', 191);
  });
});
