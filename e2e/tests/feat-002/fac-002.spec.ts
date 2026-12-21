import { expect, test } from '@playwright/test';
import { loadDiscoveryFixture, workoutGallery } from '../../support/workout-discovery';

test('Close keeps the gallery unchanged and Start opens the selected workout', { tag: ['@FEAT-002', '@FAC-002'] }, async ({ page }) => {
  const fixture = loadDiscoveryFixture('FAC-002');
  const selected = fixture.workouts[fixture.selectedWorkoutId ?? ''];
  const workouts = Object.values(fixture.workouts);
  const criteria = fixture.searchCases.matching;
  const gallery = workoutGallery(page);
  const dialog = page.getByRole('dialog', { name: 'Workout Details', exact: true });
  const detailsHeading = dialog.getByRole('heading', { name: selected.name, exact: true });

  await test.step('Given the Workouts gallery includes two Intermediate Strength workouts, "Terrace press" and "Terrace circuit"', async () => {
    await page.goto('/#/workouts');
    for (const workout of workouts) {
      const card = gallery.card(workout);
      await expect(card).toBeVisible();
      await expect(card.getByText(workout.type, { exact: true })).toBeVisible();
      await expect(card.getByText(new RegExp(`\\b${workout.difficulty}$`))).toBeVisible();
    }
  });

  await test.step('And I have selected Strength and Intermediate and searched for "Terrace"', async () => {
    await gallery.typeButton(criteria.type).click();
    await gallery.difficultyButton(criteria.difficulty).click();
    await gallery.search.fill(criteria.query);
    await gallery.expectOnlyWorkouts(workouts);
  });

  await test.step('When I choose "View details" on "Terrace circuit"', async () => {
    await gallery.viewDetails(selected).click();
  });

  await test.step('Then "Workout Details" shows "Terrace circuit" with a duration of 7 minutes and Vigorous intensity', async () => {
    await expect(detailsHeading).toBeVisible();
    await expect(dialog.getByText(`${selected.durationMs / 60_000} min`, { exact: true })).toBeVisible();
    await expect(dialog.getByText(`${selected.intensity} intensity`, { exact: true })).toBeVisible();
  });

  await test.step('And its exercises are "Offset wall push" for 2 minutes 8 seconds, "Slow stair step-up" for 2 minutes 23 seconds, and "Towel row hold" for 2 minutes 29 seconds, in that order', async () => {
    const exercises = dialog.getByRole('list').getByRole('listitem');
    await expect(exercises).toHaveCount(selected.exercises.length);
    for (const [index, exercise] of selected.exercises.entries()) {
      const row = exercises.nth(index);
      const seconds = exercise.durationMs / 1_000;
      await expect(row.getByText(exercise.name, { exact: true })).toBeVisible();
      await expect(row.getByText(`${Math.floor(seconds / 60)} min ${seconds % 60} sec`, { exact: true })).toBeVisible();
    }
  });

  await test.step('When I choose "Close"', async () => {
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  });

  await test.step('Then the details close and I remain in the Workouts gallery', async () => {
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/#\/workouts$/);
    await expect(gallery.heading).toBeVisible();
  });

  await test.step('And the Strength and Intermediate filters, the "Terrace" search, and both matching cards are unchanged', async () => {
    await expect(gallery.type.getByRole('button', { pressed: true })).toHaveText(criteria.type);
    await expect(gallery.difficulty.getByRole('button', { pressed: true })).toHaveText(criteria.difficulty);
    await expect(gallery.search).toHaveValue(criteria.query);
    await gallery.expectOnlyWorkouts(workouts);
  });

  await test.step('When I choose "View details" on "Terrace circuit" again', async () => {
    await gallery.viewDetails(selected).click();
  });

  await test.step('Then "Workout Details" shows "Terrace circuit" again', async () => {
    await expect(detailsHeading).toBeVisible();
  });

  await test.step('When I choose "Start"', async () => {
    await dialog.getByRole('button', { name: 'Start', exact: true }).click();
  });

  await test.step('Then Live Session opens with "Terrace circuit" as the selected workout', async () => {
    await expect(page).toHaveURL(/#\/live-session$/);
    await expect(gallery.main.getByRole('heading', { name: 'Live Session', level: 1, exact: true })).toBeVisible();
    await expect(gallery.main.getByText(selected.name, { exact: true })).toBeVisible();
  });
});
