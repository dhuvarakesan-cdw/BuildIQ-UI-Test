const ALL = 'All';
const DEFAULT_SEARCH_FIELDS = ['name', 'type', 'description'];
const DEFAULT_SUGGESTION_ID = 'desk-reset';

function defineWorkout({ exercises, ...details }) {
  const sequence = exercises.map(([id, name, seconds]) => Object.freeze({
    id,
    name,
    durationMs: seconds * 1_000,
  }));

  return Object.freeze({
    ...details,
    exercises: Object.freeze(sequence),
    durationMs: sequence.reduce((total, exercise) => total + exercise.durationMs, 0),
  });
}

export const workoutCatalog = Object.freeze([
  {
    id: 'desk-reset',
    name: 'Desk reset',
    type: 'Mobility',
    difficulty: 'Beginner',
    intensity: 'Gentle',
    artwork: 'teal',
    description: 'Ease out of a long sit with seated and standing movements.',
    exercises: [
      ['wrist-circles', 'Wrist circles', 40],
      ['seated-rotations', 'Seated rotations', 55],
      ['supported-heel-raises', 'Supported heel raises', 40],
    ],
  },
  {
    id: 'hip-flow',
    name: 'Hip flow',
    type: 'Mobility',
    difficulty: 'Intermediate',
    intensity: 'Steady',
    artwork: 'teal',
    description: 'Move through hip rotations and controlled transitions on the mat.',
    exercises: [
      ['bent-knee-fallouts', 'Bent-knee fallouts', 55],
      ['seated-hip-switches', 'Seated hip switches', 80],
      ['quadruped-rock-backs', 'Quadruped rock-backs', 65],
    ],
  },
  {
    id: 'rhythm-walk',
    name: 'Rhythm walk',
    type: 'Cardio',
    difficulty: 'Beginner',
    intensity: 'Steady',
    artwork: 'rose',
    description: 'Build a steady indoor walking rhythm with simple footwork.',
    exercises: [
      ['easy-room-walk', 'Easy room walk', 65],
      ['forward-toe-taps', 'Forward toe taps', 55],
      ['rhythm-step-touches', 'Rhythm step touches', 75],
    ],
  },
  {
    id: 'rhythm-surge',
    name: 'Rhythm surge',
    type: 'Cardio',
    difficulty: 'Intermediate',
    intensity: 'Vigorous',
    artwork: 'rose',
    description: 'Follow quick footwork bursts with a walking recovery.',
    exercises: [
      ['step-jacks', 'Step jacks', 50],
      ['skater-steps', 'Skater steps', 70],
      ['room-walk-recovery', 'Room walk recovery', 65],
      ['quick-heel-digs', 'Quick heel digs', 55],
    ],
  },
  {
    id: 'chair-strength',
    name: 'Chair strength',
    type: 'Strength',
    difficulty: 'Beginner',
    intensity: 'Steady',
    artwork: 'violet',
    description: 'Use a sturdy chair for a slow, controlled leg routine.',
    exercises: [
      ['sit-to-stands', 'Sit-to-stands', 65],
      ['seated-knee-extensions', 'Seated knee extensions', 70],
      ['supported-side-leg-lifts', 'Supported side leg lifts', 55],
    ],
  },
  {
    id: 'mat-strength',
    name: 'Mat strength',
    type: 'Strength',
    difficulty: 'Intermediate',
    intensity: 'Steady',
    artwork: 'violet',
    description: 'Practice controlled floor exercises for your trunk and hips.',
    exercises: [
      ['dead-bug-reaches', 'Dead bug reaches', 65],
      ['side-lying-clamshells', 'Side-lying clamshells', 80],
      ['bear-hover-holds', 'Bear hover holds', 75],
    ],
  },
].map(defineWorkout));

const workoutsById = new Map(workoutCatalog.map((workout) => [workout.id, workout]));

export function getWorkoutById(workoutId) {
  return workoutsById.get(workoutId);
}

export function searchWorkouts({
  query = '',
  type = ALL,
  difficulty = ALL,
  searchFields = DEFAULT_SEARCH_FIELDS,
} = {}) {
  const term = query.trim().toLowerCase();

  return workoutCatalog.filter((workout) => {
    if (type !== ALL && workout.type !== type) return false;
    if (difficulty !== ALL && workout.difficulty !== difficulty) return false;
    if (!term) return true;

    return searchFields.some((field) => {
      const value = workout[field];
      return typeof value === 'string' && value.toLowerCase().includes(term);
    });
  });
}

export function selectSuggestedWorkout(preferredId = DEFAULT_SUGGESTION_ID) {
  return getWorkoutById(preferredId) ?? workoutCatalog[0];
}
