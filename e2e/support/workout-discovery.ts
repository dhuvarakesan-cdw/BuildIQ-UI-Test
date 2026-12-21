import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';

type Workout = {
  name: string;
  type: string;
  difficulty: string;
  intensity: string;
  durationMs: number;
  exercises: { name: string; durationMs: number }[];
};

type Criteria = { type: string; difficulty: string; query: string };

type Fixture = {
  workouts: Record<string, Workout>;
  searchCases: Record<string, Criteria>;
  selectedWorkoutId?: string;
};

export function loadDiscoveryFixture(criterion: string): Fixture {
  const path = resolve(__dirname, '../fixtures/feat-002-workout-discovery.seed.json');
  const seed: { scenarios: Record<string, string[]>; fixtures: Record<string, Fixture> } =
    JSON.parse(readFileSync(path, 'utf8'));
  const [key] = seed.scenarios[criterion] ?? [];
  const fixture = seed.fixtures[key];
  if (!fixture) throw new Error(`Missing workout discovery fixture for ${criterion}`);
  return fixture;
}

export function workoutGallery(page: Page) {
  const main = page.getByRole('main');
  const cards = main.getByRole('region', { name: 'Explore workouts', exact: true }).getByRole('article');
  const search = main.getByRole('searchbox', { name: 'Search workouts', exact: true });
  const type = main.getByRole('group', { name: 'Workout type', exact: true });
  const difficulty = main.getByRole('group', { name: 'Difficulty', exact: true });

  function card(workout: Workout) {
    return cards.filter({ has: page.getByRole('heading', { name: workout.name, exact: true }) });
  }

  async function expectOnlyWorkouts(workouts: Workout[]) {
    await expect(cards).toHaveCount(workouts.length);
    for (const workout of workouts) await expect(card(workout)).toBeVisible();
  }

  return {
    main, cards, card, search, type, difficulty, expectOnlyWorkouts,
    heading: main.getByRole('heading', { name: 'Workouts', level: 1, exact: true }),
    typeButton: (name: string) => type.getByRole('button', { name, exact: true }),
    difficultyButton: (name: string) => difficulty.getByRole('button', { name, exact: true }),
    viewDetails: (workout: Workout) => card(workout).getByRole('button', { name: 'View details', exact: true }),
  };
}
