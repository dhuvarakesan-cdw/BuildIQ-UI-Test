import { expect, test } from '@jest/globals';
import {
  getWorkoutById,
  searchWorkouts,
  selectSuggestedWorkout,
  workoutCatalog,
} from './workouts.js';

/** FEAT-002 / TASK-001 / AC-001: Every gallery record resolves to its original timed sequence. */
test('resolves every gallery workout to a complete workout with derived duration', () => {
  const gallery = searchWorkouts();
  expect(gallery).toEqual(workoutCatalog);
  expect(gallery.length).toBeGreaterThan(0);
  expect(new Set(gallery.map(({ id }) => id)).size).toBe(gallery.length);

  gallery.forEach((workout) => {
    expect(getWorkoutById(workout.id)).toBe(workout);
    const { id, name, type, difficulty, intensity, artwork, exercises, durationMs } = workout;
    [id, name, type, difficulty, intensity].forEach((value) => {
      expect(value).toEqual(expect.stringMatching(/\S/));
    });
    expect(['teal', 'rose', 'violet']).toContain(artwork);
    expect(exercises.length).toBeGreaterThan(0);
    expect(new Set(exercises.map((exercise) => exercise.id)).size).toBe(exercises.length);
    exercises.forEach((exercise) => {
      expect(exercise.id).toEqual(expect.stringMatching(/\S/));
      expect(exercise.name).toEqual(expect.stringMatching(/\S/));
      expect(Number.isSafeInteger(exercise.durationMs)).toBe(true);
      expect(exercise.durationMs).toBeGreaterThan(0);
    });
    expect(durationMs).toBe(exercises.reduce((total, exercise) => total + exercise.durationMs, 0));
  });

  expect(getWorkoutById('not-in-catalog')).toBeUndefined();
});

/** FEAT-002 / TASK-001 / AC-001: Search and combined filters preserve canonical workout IDs. */
test('narrows results by both filters and the configured case-insensitive search fields', () => {
  const beginnerCardio = getWorkoutById('rhythm-walk');
  const intermediateCardio = getWorkoutById('rhythm-surge');
  const beginnerFilters = { type: 'Cardio', difficulty: 'Beginner' };

  expect(searchWorkouts({ query: '  RHYTHM  ' })).toEqual([beginnerCardio, intermediateCardio]);
  const [result] = searchWorkouts({ ...beginnerFilters, query: '  RHYTHM  ' });
  expect(result).toBe(beginnerCardio);
  expect(searchWorkouts({ ...beginnerFilters, query: 'surge' })).toEqual([]);
  expect(searchWorkouts({ ...beginnerFilters, query: 'steady', searchFields: ['intensity'] }))
    .toEqual([beginnerCardio]);
  expect(searchWorkouts({ ...beginnerFilters, query: 'rhythm', searchFields: ['intensity'] }))
    .toEqual([]);
});

/** FEAT-002 / TASK-001 / AC-001: Default, custom, and fallback suggestions resolve by ID. */
test('returns a canonical workout for both configured and unknown suggestion IDs', () => {
  const defaultSuggestion = selectSuggestedWorkout();
  expect(defaultSuggestion).toBe(getWorkoutById(defaultSuggestion.id));
  expect(selectSuggestedWorkout('mat-strength')).toBe(getWorkoutById('mat-strength'));
  expect(selectSuggestedWorkout('not-in-catalog')).toBe(workoutCatalog[0]);
});
