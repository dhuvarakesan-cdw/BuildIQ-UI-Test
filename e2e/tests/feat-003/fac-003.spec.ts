import { expect, test, type Page } from '@playwright/test';
import {
  confirmEnd, exactName, expectExercise, expectFinalizedLedger, expectOtherTotals, expectSummary,
  expectTodayExercise, liveFixture, seedSession, selectedWorkout, sessionButton, sessionSnapshot,
  timezoneId, visitScreen, workoutDetails,
} from '../../support/live-session';

test.use({ timezoneId, reducedMotion: 'reduce' });

const criterion = 'FAC-003';
const tags = { tag: ['@FEAT-003', '@FAC-003'] };

async function verifyPostedOnce(
  page: Page, fixture: ReturnType<typeof liveFixture>, clock: Awaited<ReturnType<typeof seedSession>>, sessionId: string,
) {
  const total = fixture.expected.exerciseMsAfterFinalizationAndReopen!;
  await test.step('When I return to Today', async () => {
    await sessionButton(page, 'Back to Today').click();
  });
  await test.step('Then Exercise shows three minutes, including the minute from the summary', async () => {
    await expectTodayExercise(page, fixture, total);
    await expectFinalizedLedger(page, fixture, sessionId);
  });
  await test.step('And steps, active calories, standing, heart rate, and sleep are unchanged', async () => {
    await expectOtherTotals(page, fixture);
  });
  await test.step('When I revisit Live Session and return to Today', async () => {
    await visitScreen(page, 'Live Session');
    await visitScreen(page, 'Today');
  });
  await test.step('Then no second exercise record is added', async () => {
    await expectFinalizedLedger(page, fixture, sessionId);
  });
  await test.step('When I reopen Pulse in the same browser on the same day and view Today', async () => {
    await clock.reopen();
  });
  await test.step('Then Today still shows three minutes of exercise and there is only one new exercise record', async () => {
    await expectTodayExercise(page, fixture, total);
    await expectFinalizedLedger(page, fixture, sessionId);
  });
}

test('Finishing a workout adds its active exercise once', tags, async ({ page }) => {
  const fixture = liveFixture(criterion, 'finish-and-reopen');
  const workout = selectedWorkout(fixture);
  const clock = await seedSession(page, fixture);
  const details = page.getByRole('dialog', exactName('Workout Details'));
  await test.step("Given today's totals include two minutes of exercise and existing steps, active calories, standing, heart rate, and sleep", async () => {
    await page.goto('/#/today');
    await expectTodayExercise(page, fixture, fixture.startingTotals.exerciseMs);
    await expectOtherTotals(page, fixture);
  });
  await test.step('And Garden mobility has two exercises that together take one minute', async () => {
    await visitScreen(page, 'Workouts');
    await workoutDetails(page, workout);
    const exercises = details.getByRole('list').getByRole('listitem');
    await expect(exercises).toHaveCount(workout.exercises.length);
    for (const [index, exercise] of workout.exercises.entries()) {
      const row = exercises.nth(index);
      await expect(row.getByText(exercise.name, { exact: true })).toBeVisible();
      await expect(row.getByText(`0 min ${exercise.durationMs / 1_000} sec`, { exact: true })).toBeVisible();
    }
  });
  const sessionId = await test.step('When I start Garden mobility and finish both exercises in order', async () => {
    await clock.at('start');
    await details.getByRole('button', exactName('Start')).click();
    await expectExercise(page, workout, 0, 'running');
    const { checkpoint } = await sessionSnapshot(page);
    await clock.at('secondExercise');
    await expectExercise(page, workout, 1, 'running');
    await clock.at('finish');
    return checkpoint!.sessionId;
  });
  await test.step('Then Workout complete reports one minute of active exercise', async () => {
    await expectSummary(page, fixture);
  });
  await verifyPostedOnce(page, fixture, clock, sessionId);
});

test('Ending early adds only the exercise actually performed, once', tags, async ({ page }) => {
  const fixture = liveFixture(criterion, 'end-early-and-reopen');
  const workout = selectedWorkout(fixture);
  const checkpoint = fixture.storage.snapshot.checkpoint!;
  const clock = await seedSession(page, fixture);
  await test.step("Given today's totals include two minutes of exercise and existing steps, active calories, standing, heart rate, and sleep", async () => {
    await page.goto('/#/today');
    await expectTodayExercise(page, fixture, fixture.startingTotals.exerciseMs);
    await expectOtherTotals(page, fixture);
  });
  await test.step('And Evening balance resumes from its second exercise with some active exercise already saved', async () => {
    await visitScreen(page, 'Live Session');
    await expectExercise(page, workout, checkpoint.exerciseIndex, 'paused');
    expect((await sessionSnapshot(page)).checkpoint).toEqual(checkpoint);
  });
  await test.step('When I choose Resume and then confirm ending the session before the second exercise finishes', async () => {
    await clock.at('resume');
    await sessionButton(page, 'Resume').click();
    await expectExercise(page, workout, checkpoint.exerciseIndex, 'running');
    await clock.at('openEnd');
    await confirmEnd(page, () => clock.at('confirmEnd'));
  });
  await test.step('Then Session ended early reports one minute of active exercise', async () => {
    await expectSummary(page, fixture);
  });
  await verifyPostedOnce(page, fixture, clock, checkpoint.sessionId);
});
