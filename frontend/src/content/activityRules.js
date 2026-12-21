export const ACTIVITY_TYPES = Object.freeze({
  walk: 'Walking',
  run: 'Running',
  cycle: 'Cycling',
  cardio: 'Cardio',
  strength: 'Strength',
  mobility: 'Mobility',
  other: 'Other',
});

export const MINUTE_MS = 60_000;

// Provisional whole-unit inputs pending OQ-005; keep converted durations exact in DATA-002.
const wholeUnits = (min, max = Number.MAX_SAFE_INTEGER) => Object.freeze({
  parse(raw) {
    const value = typeof raw === 'string' && /^\d+(?:\.0+)?$/.test(raw) ? Number(raw) : raw;
    return Number.isSafeInteger(value) && value >= min && value <= max ? value : undefined;
  },
  invalidMessage: `Enter a whole number from ${min} to ${max}.`,
});

export const ACTIVITY_INPUT_RULES = Object.freeze({
  durationMinutes: wholeUnits(1, Math.floor(Number.MAX_SAFE_INTEGER / MINUTE_MS)),
  durationMs: wholeUnits(1),
  steps: wholeUnits(0),
  activeCalories: wholeUnits(0),
  move: wholeUnits(1),
  exercise: wholeUnits(1),
  stand: wholeUnits(1),
});

// Provisional streak convention pending OQ-003.
export const STREAK_RULES = Object.freeze({ carryYesterday: true });
