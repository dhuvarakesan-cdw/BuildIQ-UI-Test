import { expect, test } from '@playwright/test';
import { timezoneId } from '../../support/browser-local';
import {
  chart, dayButton, expectDayWindow, progressFixture, progressHeading, seedProgress, titledCard,
} from '../../support/progress';

test.use({ timezoneId });

test('A pointer and keyboard reveal the same chart detail, and selecting a calendar day reveals its exercise', { tag: ['@FEAT-004', '@FAC-002'] }, async ({ page }) => {
  const exerciseChart = chart(page, 'Exercise minutes');
  const chartDetail = titledCard(page, 'Exercise minutes').getByText('Feb 10, 2033 · 26 min', { exact: true });
  const datum = dayButton(exerciseChart, '2033-02-10');
  const calendar = titledCard(page, 'Exercise calendar');
  const january16 = dayButton(calendar, '2033-01-16');

  await test.step('Given today is February 12, 2033 and Progress shows my recorded activity', async () => {
    await seedProgress(page, progressFixture('FAC-002'));
    await page.goto('/#/progress');
    await expect(progressHeading(page)).toBeVisible();
  });
  await test.step('When I point to February 10 in "Exercise minutes"', async () => {
    await datum.hover();
  });
  await test.step('Then the chart detail reads "Feb 10, 2033 · 26 min"', async () => {
    await expect(chartDetail).toBeVisible();
  });
  await test.step('When I move the pointer away and use the keyboard to focus February 10 in the same chart', async () => {
    await page.getByRole('navigation', { name: 'Activity', exact: true })
      .getByRole('link', { name: 'Progress', exact: true }).hover();
    await expect(chartDetail).toBeHidden();
    const previousDatum = dayButton(exerciseChart, '2033-02-09');
    await previousDatum.focus();
    await expect(previousDatum).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(datum).toBeFocused();
  });
  await test.step('Then the chart detail still reads "Feb 10, 2033 · 26 min"', async () => {
    await expect(datum).toHaveAccessibleName('Feb 10, 2033 · 26 min');
    await expect(chartDetail).toBeVisible();
  });
  await test.step('And the "Exercise calendar" shows the "Last 28 days" from January 16 through February 12, with January 15 excluded', async () => {
    await expect(calendar.getByText('Last 28 days', { exact: true })).toBeVisible();
    await expectDayWindow(calendar, '2033-01-16', 28, 'min');
    await expect(dayButton(calendar, '2033-01-15')).toHaveCount(0);
  });
  await test.step('When I select January 16 in the "Exercise calendar"', async () => {
    await january16.click();
    await progressHeading(page).click();
  });
  await test.step('Then the selected day\'s detail reads "Jan 16, 2033 · 37 min"', async () => {
    await expect(january16).toHaveAttribute('aria-pressed', 'true');
    await expect(calendar.getByRole('status')).toHaveText('Jan 16, 2033 · 37 min');
  });
});
