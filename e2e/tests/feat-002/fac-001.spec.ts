import { expect, test } from '@playwright/test';
import { loadDiscoveryFixture, workoutGallery } from '../../support/workout-discovery';

test('Search narrows the combined filters and clearing restores the catalog', { tag: ['@FEAT-002', '@FAC-001'] }, async ({ page }) => {
  const { workouts, searchCases } = loadDiscoveryFixture('FAC-001');
  const footwork = workouts['lantern-footwork'];
  const march = workouts['courtyard-march'];
  const catalog = Object.values(workouts);
  const gallery = workoutGallery(page);

  await test.step('Given the Workouts gallery lists "Lantern footwork", "Courtyard march", "Lantern balance", and "Lantern intervals"', async () => {
    await page.goto('/#/workouts');
    for (const workout of catalog) await expect(gallery.card(workout)).toBeVisible();
  });

  await test.step('When I choose Cardio as the Workout type and Beginner as the Difficulty', async () => {
    await gallery.typeButton(searchCases.filtered.type).click();
    await gallery.difficultyButton(searchCases.filtered.difficulty).click();
  });

  await test.step('Then the gallery shows only "Lantern footwork" and "Courtyard march"', async () => {
    await gallery.expectOnlyWorkouts([footwork, march]);
  });

  await test.step('When I enter "Lantern" in Search workouts', async () => {
    await gallery.search.fill(searchCases.matching.query);
  });

  await test.step('Then the gallery shows only "Lantern footwork"', async () => {
    await gallery.expectOnlyWorkouts([footwork]);
  });

  await test.step('When I replace the search with "Obsidian"', async () => {
    await gallery.search.fill(searchCases['no-match'].query);
  });

  await test.step('Then the gallery shows "No workouts found"', async () => {
    await expect(gallery.main.getByText('No workouts found', { exact: true })).toBeVisible();
  });

  await test.step('And no workout cards are shown', async () => {
    await expect(gallery.cards).toHaveCount(0);
  });

  await test.step('When I choose "Clear filters"', async () => {
    await gallery.main.getByRole('button', { name: 'Clear filters', exact: true }).click();
  });

  await test.step('Then Search workouts is empty, Workout type is set to All, and neither difficulty is selected', async () => {
    await expect(gallery.search).toHaveValue(searchCases.cleared.query);
    await expect(gallery.type.getByRole('button', { pressed: true })).toHaveText(searchCases.cleared.type);
    await expect(gallery.difficultyButton('Beginner')).toHaveAttribute('aria-pressed', 'false');
    await expect(gallery.difficultyButton('Intermediate')).toHaveAttribute('aria-pressed', 'false');
  });

  await test.step('And all four workouts are shown again', async () => {
    for (const workout of catalog) await expect(gallery.card(workout)).toBeVisible();
  });
});
