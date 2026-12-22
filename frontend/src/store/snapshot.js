import { DEFAULT_TARGETS, DEFAULT_THEME, sampleHistory } from '../content/sampleHistory.js';
import { addLocalDays, isLocalDateKey, localDateKey } from './localDate.js';

export const SNAPSHOT_KEY = 'pulse.snapshot';
export const SNAPSHOT_VERSION = 1;

const SNAPSHOT_FIELDS = [
  'version', 'sampleAnchor', 'sampleRows', 'ledger', 'targets', 'theme', 'earnedBadgeIds',
  'checkpoint',
];

function hasFields(value, required, optional = []) {
  return value !== null && typeof value === 'object'
    && Object.getPrototypeOf(value) === Object.prototype
    && required.every((key) => Object.hasOwn(value, key))
    && Reflect.ownKeys(value).every((key) => required.includes(key) || optional.includes(key));
}

const isId = (value) => typeof value === 'string' && value.trim().length > 0;
const nonNegative = (value) => Number.isFinite(value) && value >= 0;
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const positive = (value) => Number.isFinite(value) && value > 0;

function everyItem(values, predicate) {
  return Array.isArray(values) && Array.from(values).every(predicate);
}

function unique(values) {
  return new Set(values).size === values.length;
}

function isSampleRow(row) {
  return hasFields(row, [
    'source', 'date', 'exerciseMs', 'steps', 'activeCalories', 'standHours', 'heartRateBpm',
    'sleepHours',
  ]) && row.source === 'sample' && isLocalDateKey(row.date) && count(row.exerciseMs)
    && count(row.steps) && nonNegative(row.activeCalories) && nonNegative(row.standHours)
    && positive(row.heartRateBpm) && nonNegative(row.sleepHours);
}

function isLedgerEntry(entry) {
  const common = ['id', 'source', 'date', 'durationMs'];
  if (!isId(entry?.id) || !isLocalDateKey(entry.date)
    || !count(entry.durationMs) || entry.durationMs === 0) return false;
  if (entry?.source === 'manual') {
    return hasFields(entry, [...common, 'activityType'], ['steps', 'activeCalories'])
      && isId(entry.activityType)
      && (!Object.hasOwn(entry, 'steps') || count(entry.steps))
      && (!Object.hasOwn(entry, 'activeCalories') || nonNegative(entry.activeCalories));
  }
  return hasFields(entry, [...common, 'workoutId', 'sessionId']) && entry.source === 'session'
    && isId(entry.workoutId) && isId(entry.sessionId);
}

function isCheckpoint(checkpoint) {
  return hasFields(checkpoint, [
    'sessionId', 'workoutId', 'exerciseIndex', 'remainingMs', 'activeMs',
  ]) && isId(checkpoint.sessionId) && isId(checkpoint.workoutId)
    && count(checkpoint.exerciseIndex) && nonNegative(checkpoint.remainingMs)
    && nonNegative(checkpoint.activeMs);
}

export function isSnapshot(snapshot) {
  if (!hasFields(snapshot, SNAPSHOT_FIELDS) || snapshot.version !== SNAPSHOT_VERSION) return false;

  const { sampleAnchor, sampleRows, ledger, targets, theme, earnedBadgeIds, checkpoint } = snapshot;
  if (!isLocalDateKey(sampleAnchor)
    || !everyItem(sampleRows, (row) => isSampleRow(row) && row.date <= sampleAnchor)
    || !unique(sampleRows.map((row) => row.date))
    || !everyItem(ledger, isLedgerEntry) || !unique(ledger.map((entry) => entry.id))
    || !hasFields(targets, ['move', 'exercise', 'stand'])
    || ![targets.move, targets.exercise, targets.stand].every(positive)
    || (theme !== 'light' && theme !== 'dark')
    || !everyItem(earnedBadgeIds, isId) || !unique(earnedBadgeIds)
    || (checkpoint !== null && !isCheckpoint(checkpoint))) return false;

  const sessions = ledger.filter((entry) => entry.source === 'session')
    .map((entry) => entry.sessionId);
  return unique(sessions) && (checkpoint === null || !sessions.includes(checkpoint.sessionId));
}

export function seedSnapshot(date) {
  const sampleAnchor = localDateKey(date);
  return {
    sampleAnchor,
    version: SNAPSHOT_VERSION,
    sampleRows: sampleHistory().map(({ daysAgo, ...row }) => ({
      ...row,
      date: addLocalDays(sampleAnchor, -daysAgo),
    })),
    ledger: [],
    targets: { ...DEFAULT_TARGETS },
    theme: DEFAULT_THEME,
    earnedBadgeIds: [],
    checkpoint: null,
  };
}

export function openSnapshot(getStorage) {
  let storage;
  let bytes;
  try {
    storage = getStorage();
    bytes = storage.getItem(SNAPSHOT_KEY);
  } catch {
    return { kind: 'unavailable', save: () => 'unavailable' };
  }

  function save(snapshot) {
    try {
      if (!isSnapshot(snapshot)) return 'save-failed';
      const encoded = JSON.stringify(snapshot);
      if (typeof encoded !== 'string') return 'save-failed';
      storage.setItem(SNAPSHOT_KEY, encoded);
      return 'saved';
    } catch {
      return 'save-failed';
    }
  }

  if (bytes === null) return { kind: 'missing', save };

  const invalid = { kind: 'invalid', save: () => 'invalid' };
  try {
    const snapshot = typeof bytes === 'string' ? JSON.parse(bytes) : null;
    if (isSnapshot(snapshot)) return { snapshot, kind: 'valid', save };
  } catch {
    return invalid;
  }
  return invalid;
}
