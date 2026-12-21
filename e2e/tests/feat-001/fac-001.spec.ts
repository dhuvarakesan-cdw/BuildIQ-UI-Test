import { expect, test } from '@playwright/test';
import { expectScreen, timezoneId } from '../../support/browser-local';
import { dailyFixture, expectRing, seedToday, weeklyChart } from '../../support/daily-activity';

test.use({ timezoneId, reducedMotion: 'reduce' });

test('Today shows goal progress, a mixed-source streak, and links to workout details and Progress', { tag: ['@FEAT-001', '@FAC-001'] }, async ({ page }) => {
  const fixture = dailyFixture('FAC-001');
  const { sampleRows, ledger, targets } = fixture.storage.snapshot;
  const details = page.getByRole('dialog', { name: 'Workout Details', exact: true });

  await test.step('Given today is June 16, 2031', async () => {
    await seedToday(page, fixture);
  });
  await test.step('And June 11 has sample exercise, but June 12 has activity without exercise', async () => {
    expect(sampleRows.find((row) => row.date === '2031-06-11')?.exerciseMs).toBeGreaterThan(0);
    expect(sampleRows.find((row) => row.date === '2031-06-12')).toMatchObject({ exerciseMs: 0, activeCalories: 59 });
  });
  await test.step('And exercise was recorded on June 13, 14, 15, and 16 through sample activity, a guided workout, a logged walk, and sample activity, respectively', async () => {
    for (const date of ['2031-06-13', '2031-06-16']) {
      expect(sampleRows.find((row) => row.date === date)?.exerciseMs).toBeGreaterThan(0);
    }
    expect(ledger).toEqual(expect.arrayContaining([
      expect.objectContaining({ date: '2031-06-14', source: 'session' }),
      expect.objectContaining({ date: '2031-06-15', source: 'manual', activityType: 'walk' }),
    ]));
  });
  await test.step('And my daily goals are 336 kcal for Move, 36 minutes for Exercise, and 8 hours for Stand', async () => {
    expect(targets).toEqual({ move: 336, exercise: 36, stand: 8 });
  });
  await test.step('When I open Today', async () => {
    await page.goto('/#/today');
  });
  await test.step('Then the Move ring shows 168 of 336 kcal, the Exercise ring shows 18 of 36 minutes, and the Stand ring shows 4 of 8 hours', async () => {
    await expectRing(page, 'Move', '168 / 336 kcal');
    await expectRing(page, 'Exercise', '18 / 36 min');
    await expectRing(page, 'Stand', '4 / 8 hr');
  });
  await test.step('And Today shows a 4-day exercise streak', async () => {
    await expect(page.getByRole('heading', { name: '4-day exercise streak' })).toBeVisible();
  });
  await test.step('When I inspect June 13 in Weekly activity', async () => {
    await weeklyChart(page).getByRole('img', { name: /^Jun 13, 2031 ·/ }).hover();
  });
  await test.step('Then I can read June 13, 2031 and 113 kcal of active calories', async () => {
    await expect(page.getByText('Jun 13, 2031 · 113 kcal', { exact: true })).toBeVisible();
  });
  await test.step('When I choose "View workout" on the suggested Desk reset workout', async () => {
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Desk reset', exact: true }) });
    await card.getByRole('button', { name: 'View workout', exact: true }).click();
  });
  await test.step('Then "Workout Details" shows Desk reset and its exercises in order: Wrist circles, Seated rotations, and Supported heel raises', async () => {
    await expect(details.getByRole('heading', { name: 'Desk reset', exact: true })).toBeVisible();
    const exercises = details.getByRole('list').getByRole('listitem');
    const exerciseNames = ['Wrist circles', 'Seated rotations', 'Supported heel raises'];
    await expect(exercises).toHaveCount(exerciseNames.length);
    for (const [index, name] of exerciseNames.entries()) {
      await expect(exercises.nth(index).getByText(name, { exact: true })).toBeVisible();
    }
  });
  await test.step('When I close the workout details and choose "View progress"', async () => {
    await details.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('link', { name: 'View progress', exact: true }).click();
  });
  await test.step('Then Progress opens', async () => {
    await expectScreen(page, 'Progress');
  });
});
