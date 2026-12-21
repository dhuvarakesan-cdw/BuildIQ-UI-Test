import {
  ACTIVITY_INPUT_RULES, ACTIVITY_TYPES, MINUTE_MS, STREAK_RULES,
} from '../content/activityRules.js';
import { addLocalDays, isLocalDateKey } from '../store/localDate.js';

const TARGET_FIELDS = ['move', 'exercise', 'stand'];
const OPTIONAL_FIELDS = ['steps', 'activeCalories'];
const FIRST_LOCAL_DAY = '0001-01-01';

function readNumber(input, field, fieldErrors, optional = false) {
  const raw = typeof input === 'string' ? input.trim() : input;
  const { parse, invalidMessage } = ACTIVITY_INPUT_RULES[field];
  if (raw === undefined || raw === null || raw === '') {
    if (!optional) fieldErrors[field] = 'Enter a value.';
    return undefined;
  }
  const value = parse(raw);
  if (value === undefined) fieldErrors[field] = invalidMessage;
  return value;
}

function validateManualFields(input, durationField) {
  const { activityType } = input ?? {};
  const fieldErrors = {};
  if (typeof activityType !== 'string' || !Object.hasOwn(ACTIVITY_TYPES, activityType)) {
    fieldErrors.activityType = 'Choose an activity.';
  }
  const duration = readNumber(input?.[durationField], durationField, fieldErrors);
  const metrics = {};
  OPTIONAL_FIELDS.forEach((field) => {
    const amount = readNumber(input?.[field], field, fieldErrors, true);
    if (amount !== undefined) metrics[field] = amount;
  });
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  const durationMs = durationField === 'durationMinutes' ? duration * MINUTE_MS : duration;
  return { value: { activityType, durationMs, ...metrics } };
}

export function validateManualActivity(input) {
  return validateManualFields(input, 'durationMinutes');
}

export function validateManualEntry(entry, date) {
  const { value, fieldErrors = {} } = validateManualFields(entry, 'durationMs');
  if (entry?.source !== 'manual') fieldErrors.source = 'Expected a manual activity.';
  if (entry?.date !== date) fieldErrors.date = 'Activity must be logged for today.';
  if (typeof entry?.id !== 'string' || !entry.id.trim()) {
    fieldErrors.id = 'Expected an activity identifier.';
  }
  return Object.keys(fieldErrors).length
    ? { fieldErrors } : { value: { ...value, source: 'manual', date, id: entry.id } };
}

export function validateTargets(input) {
  const fieldErrors = {};
  const value = Object.fromEntries(TARGET_FIELDS.map((field) => [
    field, readNumber(input?.[field], field, fieldErrors),
  ]));
  return Object.keys(fieldErrors).length ? { fieldErrors } : { value };
}

function summarizeDay(date, sample, entries) {
  const totals = {
    date,
    exerciseMs: sample?.exerciseMs ?? 0,
    steps: sample?.steps ?? 0,
    activeCalories: sample?.activeCalories ?? 0,
    standHours: sample?.standHours ?? null,
    heartRateBpm: sample?.heartRateBpm ?? null,
    sleepHours: sample?.sleepHours ?? null,
    sample,
    entries,
  };
  entries.forEach((entry) => {
    totals.exerciseMs += entry.durationMs;
    totals.steps += entry.steps ?? 0;
    totals.activeCalories += entry.activeCalories ?? 0;
  });
  return totals;
}

export function selectActivityRange({ sampleRows, ledger }, start, end) {
  if (!isLocalDateKey(start) || !isLocalDateKey(end) || start > end) {
    throw new RangeError('Expected an ordered range of local dates.');
  }
  const inRange = ({ date }) => date >= start && date <= end;
  const samplesByDate = new Map(sampleRows.filter(inRange).map((row) => [row.date, row]));
  const entriesByDate = new Map();
  ledger.filter(inRange).forEach((entry) => {
    const { date } = entry;
    if (!entriesByDate.has(date)) entriesByDate.set(date, []);
    entriesByDate.get(date).push(entry);
  });

  const days = [];
  let date = start;
  while (date <= end) {
    days.push(summarizeDay(date, samplesByDate.get(date) ?? null, entriesByDate.get(date) ?? []));
    if (date === end) break;
    date = addLocalDays(date, 1);
  }
  return days;
}

export function selectDailyActivity(snapshot, date) {
  const [day] = selectActivityRange(snapshot, date, date);
  return day;
}

export function selectExerciseStreak({ sampleRows, ledger }, today, {
  carryYesterday = STREAK_RULES.carryYesterday,
} = {}) {
  if (!isLocalDateKey(today)) throw new RangeError('Expected a local date.');
  const eligibleDays = new Set([
    ...sampleRows.filter(({ exerciseMs }) => exerciseMs > 0).map(({ date }) => date),
    ...ledger.filter(({ durationMs }) => durationMs > 0).map(({ date }) => date),
  ]);
  let date = today;
  if (carryYesterday && !eligibleDays.has(today) && today !== FIRST_LOCAL_DAY) {
    date = addLocalDays(today, -1);
  }
  let streak = 0;
  while (eligibleDays.has(date)) {
    streak += 1;
    if (date === FIRST_LOCAL_DAY) break;
    date = addLocalDays(date, -1);
  }
  return streak;
}

function ringRatio(total, target) {
  return total !== null && Number.isFinite(target) && target > 0 ? total / target : null;
}

export function selectRingRatios(day, targets) {
  return {
    move: ringRatio(day.activeCalories, targets.move),
    exercise: ringRatio(day.exerciseMs / MINUTE_MS, targets.exercise),
    stand: ringRatio(day.standHours, targets.stand),
  };
}
