import { expect, test } from '@playwright/test';
import { activityLink, expectScreen, timezoneId } from '../../support/browser-local';
import {
  activityDialog, dailyFixture, expectMetric, expectMetricDate, expectRing, expectWeeklyValue,
  manualActivity, openToday, saveActivity,
} from '../../support/daily-activity';

test.use({ timezoneId, reducedMotion: 'reduce' });

test('Manual logs add only the values entered and preserve sample-only metrics', { tag: ['@FEAT-001', '@FAC-002'] }, async ({ page }) => {
  const fixture = dailyFixture('FAC-002');
  const logButton = page.getByRole('button', { name: 'Log activity', exact: true });
  const dialog = activityDialog(page);

  async function expectTotals(exercise: number, steps: string, calories: number) {
    await expectRing(page, 'Exercise', `${exercise} / 43 min`);
    await expectMetric(page, 'Steps', steps);
    await expectRing(page, 'Move', `${calories} / 345 kcal`);
    await expectMetric(page, 'Active calories', `${calories} kcal`);
  }

  async function expectSampleMetrics() {
    await expectRing(page, 'Stand', '5 / 9 hr');
    await expectMetric(page, 'Heart rate', '67 bpm');
    await expectMetric(page, 'Sleep', '6.8 hr');
  }

  await test.step('Given Today is open on July 22, 2031 with 19 exercise minutes, 2,853 steps, and 203 active kcal', async () => {
    await openToday(page, fixture);
    await expectMetricDate(page, 'Jul 22');
    await expectTotals(19, '2,853', 203);
  });
  await test.step("And today's sample shows 5 stand hours, a heart rate of 67 bpm, and 6.8 hours of sleep", expectSampleMetrics);
  await test.step('When I save a 14-minute Walking activity with Steps and Active calories left blank', async () => {
    await logButton.click();
    await saveActivity(dialog, manualActivity(fixture));
  });
  await test.step('Then Exercise rises to 33 minutes, Steps stays at 2,853, and Move and Active calories stay at 203 kcal', async () => {
    await expectTotals(33, '2,853', 203);
  });
  await test.step('And Weekly activity still shows 203 active kcal for July 22', async () => {
    await expectWeeklyValue(page, 'Jul 22, 2031', 203);
  });
  await test.step('When I save a 17-minute Running activity with 914 steps and 76 active kcal', async () => {
    await logButton.click();
    await saveActivity(dialog, manualActivity(fixture, 1));
  });
  await test.step('Then Exercise rises to 50 minutes, Steps rises to 3,767, and Move and Active calories rise to 279 kcal', async () => {
    await expectTotals(50, '3,767', 279);
  });
  await test.step('And Stand stays at 5 hours, Heart rate stays at 67 bpm, and Sleep stays at 6.8 hours', expectSampleMetrics);
  await test.step('And Weekly activity shows 279 active kcal for July 22 and still shows 121 active kcal for July 21', async () => {
    await expectWeeklyValue(page, 'Jul 22, 2031', 279);
    await expectWeeklyValue(page, 'Jul 21, 2031', 121);
  });
  await test.step('When I open Progress', async () => {
    await activityLink(page, 'Progress').click();
  });
  await test.step('Then activity history for July 22 reflects both logs, with 50 exercise minutes, 3,767 steps, and 279 active kcal', async () => {
    await expectScreen(page, 'Progress');
    const main = page.getByRole('main');
    const date = main.getByText(/\bJul(?:y)? 22(?:, 2031)?\b/);
    const historyEntry = main.getByRole('row').or(main.getByRole('article')).or(main.getByRole('listitem'))
      .filter({ has: date, hasText: '3,767' });
    await expect(historyEntry).toBeVisible();
    await expect(historyEntry).toContainText(/\b50\s*min(?:utes?)?\b/i);
    await expect(historyEntry).toContainText(/\b3,767\b/);
    await expect(historyEntry).toContainText(/\b279\s*(?:active\s+)?kcal\b/i);
  });
});
