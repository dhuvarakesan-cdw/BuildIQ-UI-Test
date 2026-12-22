import { expect, test } from '@playwright/test';
import {
  confirmEnd, durationText, exactName, expectExercise, expectFinalizedLedger, expectNoNewActivity,
  expectSummary, expectTodayExercise, liveFixture, seedSession, selectedWorkout, sessionButton,
  sessionSnapshot, timezoneId, workoutDetails,
} from '../../support/live-session';

test.use({ timezoneId, reducedMotion: 'reduce' });

test('Skip an exercise and reopen the saved workout paused', { tag: ['@FEAT-003', '@FAC-001'] }, async ({ page }) => {
  const fixture = liveFixture('FAC-001', 'skip-and-reopen-paused');
  const workout = selectedWorkout(fixture);
  const expected = fixture.expected.savedCheckpoint!;
  const clock = await seedSession(page, fixture);
  const timer = page.getByRole('timer', exactName('Time remaining'));
  const details = page.getByRole('dialog', exactName('Workout Details'));

  await test.step('Given Porch warmup lists Side bends followed by Standing reaches', async () => {
    await page.goto('/#/workouts');
    await workoutDetails(page, workout);
    const exercises = details.getByRole('list').getByRole('listitem');
    await expect(exercises).toHaveCount(workout.exercises.length);
    for (const [index, exercise] of workout.exercises.entries()) {
      await expect(exercises.nth(index).getByText(exercise.name, { exact: true })).toBeVisible();
    }
  });
  await test.step('And there is no saved session or recorded exercise today', async () => {
    expect((await sessionSnapshot(page)).checkpoint).toBeNull();
    await expectNoNewActivity(page, fixture);
  });
  await test.step('When I choose Start from the Porch warmup details', async () => {
    await clock.at('start');
    await details.getByRole('button', exactName('Start')).click();
  });
  await test.step('Then Side bends is in progress and Standing reaches is up next', async () => {
    await expectExercise(page, workout, 0, 'running');
    await expect(page.getByText(`Up next: ${workout.exercises[1].name} ·`, { exact: false })).toBeVisible();
  });
  await test.step('When I choose Pause partway through Side bends', async () => {
    await clock.at('pause');
    await sessionButton(page, 'Pause').click();
  });
  await test.step('Then Side bends is paused and Resume is available', async () => {
    await expectExercise(page, workout, 0, 'paused');
    await expect(sessionButton(page, 'Resume')).toBeEnabled();
  });
  await test.step('When I choose Resume', async () => {
    await clock.at('resume');
    await sessionButton(page, 'Resume').click();
  });
  await test.step('Then Side bends is in progress again', async () => {
    await expectExercise(page, workout, 0, 'running');
  });
  await test.step('When I choose Skip before Side bends finishes', async () => {
    await clock.at('skip');
    await sessionButton(page, 'Skip').click();
  });
  await test.step('Then Standing reaches is in progress as the second exercise', async () => {
    await expectExercise(page, workout, 1, 'running');
  });
  const saved = await test.step('When I make some progress in Standing reaches and reopen Live Session in the same browser', async () => {
    await clock.at('saveBeforeReopen');
    await expect(timer).toHaveText(`${durationText(expected.remainingMs)} remaining`);
    const { checkpoint } = await sessionSnapshot(page);
    expect(checkpoint).toMatchObject({
      workoutId: expected.workoutId, exerciseIndex: expected.exerciseIndex,
      remainingMs: expected.remainingMs, activeMs: expected.activeMs,
    });
    await clock.reopen();
    return checkpoint!;
  });
  await test.step('Then Standing reaches is restored paused at the saved point', async () => {
    await expectExercise(page, workout, 1, 'paused');
    await expect(timer).toHaveText(`${durationText(expected.remainingMs)} remaining`);
    expect((await sessionSnapshot(page)).checkpoint).toEqual(saved);
  });
  await test.step('And Resume is required to continue', async () => {
    await expect(sessionButton(page, 'Resume')).toBeEnabled();
    await expect(sessionButton(page, 'Pause')).toBeHidden();
  });
  await test.step('When I choose Resume', async () => {
    await clock.at('resumeAfterReopen');
    await sessionButton(page, 'Resume').click();
  });
  await test.step('Then Standing reaches is in progress again', async () => {
    await expectExercise(page, workout, 1, 'running');
  });
  await test.step('When I immediately confirm ending the session', async () => {
    await clock.at('openEnd');
    await confirmEnd(page, () => clock.at('confirmEnd'));
  });
  await test.step("Then the summary and today's exercise total credit only the active exercise I did before reopening, not the unused part of Side bends", async () => {
    await expectSummary(page, fixture);
    await sessionButton(page, 'Back to Today').click();
    await expectTodayExercise(page, fixture, fixture.expected.exerciseMsAfterReopenAndEnd!);
    await expectFinalizedLedger(page, fixture, saved.sessionId);
  });
});
