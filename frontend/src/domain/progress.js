import { MINUTE_MS } from '../content/activityRules.js';
import { addLocalDays } from '../store/localDate.js';
import { selectDailyActivity } from './activity.js';

const PERIOD_LENGTHS = Object.freeze({ week: 7, month: 30 });
const CALENDAR_LENGTH = 28;
const NO_RECORD = Object.freeze({ steps: null, exerciseMinutes: null, activeCalories: null });

function selectRecordedDays({ sampleRows, ledger }) {
  const factsByDate = new Map();

  function factsFor(date) {
    if (!factsByDate.has(date)) factsByDate.set(date, { sampleRows: [], ledger: [] });
    return factsByDate.get(date);
  }

  sampleRows.forEach((row) => factsFor(row.date).sampleRows.push(row));
  ledger.forEach((entry) => factsFor(entry.date).ledger.push(entry));

  const recordedDays = new Map();
  factsByDate.forEach((facts, date) => {
    const { sample, entries, exerciseMs, steps, activeCalories } = selectDailyActivity(facts, date);
    const hasMetric = (metric) => Number.isFinite(sample?.[metric])
      || entries.some((entry) => Number.isFinite(entry[metric]));

    recordedDays.set(date, {
      steps: hasMetric('steps') ? steps : null,
      exerciseMinutes: exerciseMs / MINUTE_MS,
      activeCalories: hasMetric('activeCalories') ? activeCalories : null,
    });
  });
  return recordedDays;
}

function selectWindow(today, length, valueForDate) {
  return Object.fromEntries(Array.from({ length }, (_, index) => {
    const date = addLocalDays(today, index - (length - 1));
    return [date, valueForDate(date)];
  }));
}

export function selectProgress(snapshot, today, period = 'week') {
  if (!Object.hasOwn(PERIOD_LENGTHS, period)) throw new RangeError('Unknown progress period.');

  const recordedDays = selectRecordedDays(snapshot);
  const series = selectWindow(today, PERIOD_LENGTHS[period], (date) => (
    recordedDays.get(date) ?? NO_RECORD
  ));
  const calendar = selectWindow(today, CALENDAR_LENGTH, (date) => (
    recordedDays.get(date)?.exerciseMinutes ?? null
  ));
  const bests = { ...NO_RECORD };
  recordedDays.forEach((day) => {
    Object.entries(day).forEach(([metric, value]) => {
      if (value !== null && (bests[metric] === null || value > bests[metric])) {
        bests[metric] = value;
      }
    });
  });

  return { series, calendar, bests };
}
