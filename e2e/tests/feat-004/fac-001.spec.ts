import { expect, test } from '@playwright/test';
import { timezoneId } from '../../support/browser-local';
import {
  expectChartValues, expectChartWindow, expectDateExcluded, periodTab, progressFixture, progressHeading, seedProgress,
} from '../../support/progress';

test.use({ timezoneId });

test('Week and Month show the correct dates and daily values in every chart', { tag: ['@FEAT-004', '@FAC-001'] }, async ({ page }) => {
  const fixture = progressFixture('FAC-001');
  const october28: [string, string, string] = ['3,138 steps', '23 min', '172 kcal'];
  const november3: [string, string, string] = ['4,329 steps', '31 min', '243 kcal'];
  let originalWeek: Awaited<ReturnType<typeof expectChartWindow>>;

  await test.step('Given today is November 3, 2032 and I have recorded activity in and before the last 30 days', async () => {
    await seedProgress(page, fixture);
  });
  await test.step('When I open Progress', async () => {
    await page.goto('/#/progress');
    await expect(progressHeading(page)).toBeVisible();
  });
  await test.step('Then "Week" is selected and each chart shows 7 dates from October 28 through November 3, inclusive', async () => {
    await expect(periodTab(page, 'Week')).toHaveAttribute('aria-selected', 'true');
    originalWeek = await expectChartWindow(page, '2032-10-28', 7);
  });
  await test.step('And October 28 shows 3,138 steps, 23 min of exercise, and 172 kcal of active calories', async () => {
    await expectChartValues(page, '2032-10-28', october28);
  });
  await test.step('And November 3 shows 4,329 steps, 31 min of exercise, and 243 kcal of active calories', async () => {
    await expectChartValues(page, '2032-11-03', november3);
  });
  await test.step('And October 27 is not shown in any chart', async () => {
    await expectDateExcluded(page, '2032-10-27');
  });
  await test.step('When I select "Month"', async () => {
    await periodTab(page, 'Month').click();
  });
  await test.step('Then each chart shows 30 dates from October 5 through November 3, inclusive', async () => {
    await expect(periodTab(page, 'Month')).toHaveAttribute('aria-selected', 'true');
    await expectChartWindow(page, '2032-10-05', 30);
  });
  await test.step('And October 5 shows 1,286 steps, 11 min of exercise, and 74 kcal of active calories', async () => {
    await expectChartValues(page, '2032-10-05', ['1,286 steps', '11 min', '74 kcal']);
  });
  await test.step('And October 27 shows 2,754 steps, 19 min of exercise, and 138 kcal of active calories', async () => {
    await expectChartValues(page, '2032-10-27', ['2,754 steps', '19 min', '138 kcal']);
  });
  await test.step('And October 4 is not shown in any chart', async () => {
    await expectDateExcluded(page, '2032-10-04');
  });
  await test.step('And October 28 and November 3 show the same values and units as in Week', async () => {
    await expectChartValues(page, '2032-10-28', october28);
    await expectChartValues(page, '2032-11-03', november3);
  });
  await test.step('When I return to "Week"', async () => {
    await periodTab(page, 'Week').click();
  });
  await test.step('Then each chart again shows only October 28 through November 3, with the same daily values and units as before', async () => {
    await expect(periodTab(page, 'Week')).toHaveAttribute('aria-selected', 'true');
    expect(await expectChartWindow(page, '2032-10-28', 7)).toEqual(originalWeek);
  });
});
