import { expect, test, type Page } from '@playwright/test';
import {
  changeVisibility, endingDialog, exactName, expectExercise, expectNoNewActivity, liveFixture,
  seedSession, selectedWorkout, sessionButton, sessionSnapshot, timezoneId, workoutDetails,
} from '../../support/live-session';

test.use({ timezoneId, reducedMotion: 'reduce' });

const criterion = 'FAC-002';
const tags = { tag: ['@FEAT-003', '@FAC-002'] };

async function openEnd(page: Page) {
  await sessionButton(page, 'End').click();
  await expect(endingDialog(page)).toBeVisible();
}

async function cancelEnd(page: Page) {
  await endingDialog(page).getByRole('button', exactName('Cancel')).click();
}

test('Cancel End while a workout is running', tags, async ({ page }) => {
  const fixture = liveFixture(criterion, 'cancel-running');
  const workout = selectedWorkout(fixture);
  const clock = await seedSession(page, fixture);
  const sessionId = await test.step('Given Side steps is in progress in Window reset and no activity has been recorded today', async () => {
    await page.goto('/#/workouts');
    const details = await workoutDetails(page, workout);
    await clock.at('start');
    await details.getByRole('button', exactName('Start')).click();
    await expectExercise(page, workout, 0, 'running');
    await expectNoNewActivity(page, fixture);
    return (await sessionSnapshot(page)).checkpoint!.sessionId;
  });
  await test.step('When I choose End and the Confirm Ending a Session dialog opens', async () => {
    await clock.at('openEnd');
    await openEnd(page);
  });
  await test.step('And I choose Cancel without leaving the page', async () => {
    await clock.at('cancel');
    await cancelEnd(page);
  });
  await test.step('Then the dialog closes and Side steps is in progress again in the same session', async () => {
    await expect(endingDialog(page)).toBeHidden();
    await expectExercise(page, workout, 0, 'running');
    expect((await sessionSnapshot(page)).checkpoint?.sessionId).toBe(sessionId);
  });
  await test.step('And no activity is recorded', async () => {
    await expectNoNewActivity(page, fixture);
  });
});

test('Cancel End while a workout is paused', tags, async ({ page }) => {
  const fixture = liveFixture(criterion, 'cancel-paused');
  const workout = selectedWorkout(fixture);
  const clock = await seedSession(page, fixture);
  await test.step('Given a saved Window reset session is restored paused on Shoulder rolls', async () => {
    await page.goto('/#/live-session');
    await expectExercise(page, workout, 1, 'paused');
  });
  await test.step('And no activity has been recorded today', async () => {
    await expectNoNewActivity(page, fixture);
  });
  await test.step('When I choose End and the Confirm Ending a Session dialog opens', async () => {
    await clock.at('openEnd');
    await openEnd(page);
  });
  await test.step('And I choose Cancel', async () => {
    await clock.at('cancel');
    await cancelEnd(page);
  });
  await test.step('Then the dialog closes and Shoulder rolls is still paused in the same session', async () => {
    await expect(endingDialog(page)).toBeHidden();
    await expectExercise(page, workout, 1, 'paused');
    expect((await sessionSnapshot(page)).checkpoint).toEqual(fixture.storage.snapshot.checkpoint);
  });
  await test.step('And Resume is available and no activity is recorded', async () => {
    await expect(sessionButton(page, 'Resume')).toBeEnabled();
    await expectNoNewActivity(page, fixture);
  });
});

test('Cancel End after the page has been hidden', tags, async ({ page }) => {
  const fixture = liveFixture(criterion, 'cancel-after-page-hidden');
  const workout = selectedWorkout(fixture);
  const clock = await seedSession(page, fixture);
  const sessionId = await test.step('Given Side steps is in progress in Window reset and no activity has been recorded today', async () => {
    await page.goto('/#/workouts');
    const details = await workoutDetails(page, workout);
    await clock.at('start');
    await details.getByRole('button', exactName('Start')).click();
    await expectExercise(page, workout, 0, 'running');
    await expectNoNewActivity(page, fixture);
    return (await sessionSnapshot(page)).checkpoint!.sessionId;
  });
  await test.step('When I choose End and the Confirm Ending a Session dialog opens', async () => {
    await clock.at('openEnd');
    await openEnd(page);
  });
  await test.step('And I hide the page and return before choosing Cancel', async () => {
    await clock.at('hidePage');
    await changeVisibility(page, true);
    await clock.at('showPage');
    await changeVisibility(page, false);
    await clock.at('cancel');
    await cancelEnd(page);
  });
  await test.step('Then the dialog closes and Side steps is paused in the same session', async () => {
    await expect(endingDialog(page)).toBeHidden();
    await expectExercise(page, workout, 0, 'paused');
    expect((await sessionSnapshot(page)).checkpoint?.sessionId).toBe(sessionId);
  });
  await test.step('And no activity is recorded', async () => {
    await expectNoNewActivity(page, fixture);
  });
  await test.step('When I choose Resume', async () => {
    await clock.at('resume');
    await sessionButton(page, 'Resume').click();
  });
  await test.step('Then Side steps is in progress again', async () => {
    await expectExercise(page, workout, 0, 'running');
  });
});
