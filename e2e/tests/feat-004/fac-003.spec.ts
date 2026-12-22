import { expect, test, type JSHandle } from '@playwright/test';
import { timezoneId } from '../../support/browser-local';
import { activityDialog, expectMetric, saveActivity } from '../../support/daily-activity';
import {
  dayButton, expectChartValue, expectChartValues, expectDateExcluded, periodTab, progressFixture, progressHeading,
  seedProgress, titledCard,
} from '../../support/progress';

test.use({ timezoneId });

test('A new activity updates daily totals and replaces only the personal best it exceeds', { tag: ['@FEAT-004', '@FAC-003'] }, async ({ page }) => {
  const fixture = progressFixture('FAC-003');
  const calendar = titledCard(page, 'Exercise calendar');
  const navigation = page.getByRole('navigation', { name: 'Activity', exact: true });
  const status = calendar.getByRole('status');
  const today = fixture.clock.initialLocalDate;
  let originalDocument: JSHandle<Document>;

  await test.step('Given today is August 18, 2033 and I am viewing Progress', async () => {
    await seedProgress(page, fixture);
    await page.goto('/#/progress');
    await expect(progressHeading(page)).toBeVisible();
    originalDocument = await page.evaluateHandle(() => document);
  });
  await test.step('And today\'s charts show 2,461 steps, 16 min of exercise, and 157 kcal of active calories', async () => {
    await expectChartValues(page, today, ['2,461 steps', '16 min', '157 kcal']);
  });
  await test.step('And the "Exercise calendar" shows 16 min for August 18', async () => {
    await expect(status).toHaveText('Aug 18, 2033 · 16 min');
  });
  await test.step('And the highest recorded days have 7,481 steps on August 12, 39 min of exercise on August 16, and 486 kcal of active calories on July 18', async () => {
    await expectChartValue(page, 'Steps', '2033-08-12', '7,481 steps');
    await expectChartValue(page, 'Exercise minutes', '2033-08-16', '39 min');
    await expectMetric(page, 'Most active calories', '486 kcal');
  });
  await test.step('And "Personal bests" shows those three totals even though July 18 is outside both chart periods', async () => {
    await expectDateExcluded(page, '2033-07-18');
    await periodTab(page, 'Month').click();
    await expect(periodTab(page, 'Month')).toHaveAttribute('aria-selected', 'true');
    await expectDateExcluded(page, '2033-07-18');
    await expect(page.getByRole('heading', { name: 'Personal bests', exact: true })).toBeVisible();
    await expectMetric(page, 'Most steps', '7,481 steps');
    await expectMetric(page, 'Most exercise', '39 min');
    await expectMetric(page, 'Most active calories', '486 kcal');
  });
  await test.step('When I go to Today, open "Log activity", and save a 29-minute Walking activity with 913 steps and 71 active kcal', async () => {
    const activity = fixture.actions?.find(({ type }) => type === 'append-manual-activity')?.activity;
    if (!activity) throw new Error('Missing the approved Walking activity');
    await navigation.getByRole('link', { name: 'Today', exact: true }).click();
    await page.getByRole('button', { name: 'Log activity', exact: true }).click();
    const dialog = activityDialog(page);
    await expect(dialog).toBeVisible();
    await saveActivity(dialog, activity);
    await expect(dialog).toBeHidden();
  });
  await test.step('And I return to Progress without reloading the page', async () => {
    await navigation.getByRole('link', { name: 'Progress', exact: true }).click();
    await expect(progressHeading(page)).toBeVisible();
    const stayedOnSameDocument = await page.evaluate((original) => document === original, originalDocument);
    expect(stayedOnSameDocument, 'Today and Progress should share the original document').toBe(true);
  });
  await test.step('Then the charts show 3,374 steps, 45 min of exercise, and 228 kcal of active calories for August 18', async () => {
    await expectChartValues(page, today, ['3,374 steps', '45 min', '228 kcal']);
  });
  await test.step('And the "Exercise calendar" shows 45 min for August 18 and still shows 39 min for August 16', async () => {
    await dayButton(calendar, today).click();
    await expect(status).toHaveText('Aug 18, 2033 · 45 min');
    await dayButton(calendar, '2033-08-16').click();
    await expect(status).toHaveText('Aug 16, 2033 · 39 min');
  });
  await test.step('And "Most exercise" rises to 45 min, while "Most steps" stays at 7,481 steps and "Most active calories" stays at 486 kcal', async () => {
    await expectMetric(page, 'Most exercise', '45 min');
    await expectMetric(page, 'Most steps', '7,481 steps');
    await expectMetric(page, 'Most active calories', '486 kcal');
  });
});
