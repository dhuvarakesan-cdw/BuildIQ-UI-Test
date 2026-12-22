import { test } from '@playwright/test';
import {
  confirmEnd, exactName, expectFinalizedLedger, expectOtherTotals, expectSummary, expectTodayExercise,
  liveFixture, seedSession, selectedWorkout, sessionButton, timezoneId, visitScreen, workoutDetails,
} from '../../support/live-session';

test.use({ timezoneId, reducedMotion: 'reduce' });

test('Ending before exercising does not add an exercise record', { tag: ['@FEAT-003', '@FAC-004'] }, async ({ page }) => {
  const fixture = liveFixture('FAC-004', 'end-without-active-exercise');
  const workout = selectedWorkout(fixture);
  const clock = await seedSession(page, fixture);
  await test.step("Given today's totals already include five minutes of exercise and existing steps, active calories, standing, heart rate, and sleep", async () => {
    await page.goto('/#/today');
    await expectTodayExercise(page, fixture, fixture.startingTotals.exerciseMs);
    await expectOtherTotals(page, fixture);
  });
  await test.step('When I start Hallway warmup and immediately confirm ending the session without doing any active exercise', async () => {
    await visitScreen(page, 'Workouts');
    const details = await workoutDetails(page, workout);
    await clock.at('start');
    await details.getByRole('button', exactName('Start')).click();
    await clock.at('openEnd');
    await confirmEnd(page, () => clock.at('confirmEnd'));
  });
  await test.step('Then Session ended early reports that no active exercise time was recorded', async () => {
    await expectSummary(page, fixture);
  });
  await test.step('When I return to Today and reopen Pulse in the same browser on the same day', async () => {
    await sessionButton(page, 'Back to Today').click();
    await expectTodayExercise(page, fixture, fixture.startingTotals.exerciseMs);
    await clock.reopen();
  });
  await test.step("Then all of today's totals are unchanged and no new exercise record exists", async () => {
    await expectTodayExercise(page, fixture, fixture.expected.exerciseMsAfterFinalizationAndReopen!);
    await expectOtherTotals(page, fixture);
    await expectFinalizedLedger(page, fixture);
  });
});
