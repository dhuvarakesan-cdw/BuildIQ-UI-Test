export const DEFAULT_TARGETS = Object.freeze({ move: 450, exercise: 30, stand: 10 });
export const DEFAULT_THEME = 'light';

const MINUTE_MS = 60_000;

const SAMPLE_HISTORY = [
  { daysAgo: 0, exerciseMinutes: 18, steps: 3620, activeCalories: 176, standHours: 4,
    heartRateBpm: 68, sleepHours: 7.4 },
  { daysAgo: 1, exerciseMinutes: 32, steps: 6140, activeCalories: 384, standHours: 9,
    heartRateBpm: 71, sleepHours: 7.1 },
  { daysAgo: 2, exerciseMinutes: 24, steps: 4890, activeCalories: 295, standHours: 7,
    heartRateBpm: 69, sleepHours: 8.0 },
  { daysAgo: 4, exerciseMinutes: 41, steps: 7380, activeCalories: 427, standHours: 10,
    heartRateBpm: 73, sleepHours: 6.8 },
  { daysAgo: 6, exerciseMinutes: 27, steps: 5320, activeCalories: 310, standHours: 8,
    heartRateBpm: 70, sleepHours: 7.6 },
  { daysAgo: 9, exerciseMinutes: 36, steps: 6850, activeCalories: 402, standHours: 9,
    heartRateBpm: 72, sleepHours: 7.2 },
];

export function sampleHistory() {
  return SAMPLE_HISTORY.map(({ daysAgo, exerciseMinutes, ...metrics }) => ({
    daysAgo,
    ...metrics,
    source: 'sample',
    exerciseMs: exerciseMinutes * MINUTE_MS,
  }));
}
