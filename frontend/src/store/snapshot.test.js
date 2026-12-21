import { expect, jest, test } from '@jest/globals';
import { DEFAULT_TARGETS, DEFAULT_THEME, sampleHistory } from '../content/sampleHistory.js';
import { SNAPSHOT_KEY, SNAPSHOT_VERSION, openSnapshot, seedSnapshot } from './snapshot.js';

const beforeMidnight = new Date(2024, 1, 29, 23, 59, 59, 999);
const afterMidnight = new Date(2024, 2, 1, 0, 0);

function memoryStorage(initialBytes = null) {
  const records = new Map(initialBytes === null ? [] : [[SNAPSHOT_KEY, initialBytes]]);
  return {
    getItem: jest.fn((key) => records.get(key) ?? null),
    setItem: jest.fn((key, value) => { records.set(key, value); }),
    removeItem: jest.fn((key) => { records.delete(key); }),
  };
}

/** FEAT-006 / TASK-003 / AC-005: Seeds relative to the local day across leap-day midnight. */
test.each([
  { date: beforeMidnight, anchor: '2024-02-29', monthIndex: 1, day: 29 },
  { date: afterMidnight, anchor: '2024-03-01', monthIndex: 2, day: 1 },
])('a fresh snapshot on $anchor dates each bundled sample by calendar day', ({
  date, anchor, monthIndex, day,
}) => {
  const snapshot = seedSnapshot(date);

  expect(snapshot).toEqual({
    sampleAnchor: anchor,
    version: SNAPSHOT_VERSION,
    sampleRows: sampleHistory().map(({ daysAgo, ...metrics }) => {
      const expected = new Date(2024, monthIndex, day - daysAgo, 12);
      const month = String(expected.getMonth() + 1).padStart(2, '0');
      const dateOfMonth = String(expected.getDate()).padStart(2, '0');
      return { ...metrics, date: `${expected.getFullYear()}-${month}-${dateOfMonth}` };
    }),
    ledger: [],
    targets: DEFAULT_TARGETS,
    theme: DEFAULT_THEME,
    earnedBadgeIds: [],
    checkpoint: null,
  });
});

/** FEAT-006 / TASK-003 / AC-005: Writes a missing snapshot and reads it at the same key. */
test('uses one stable key to save and hydrate a snapshot', () => {
  const storage = memoryStorage();
  const getStorage = () => storage;
  const snapshot = seedSnapshot(afterMidnight);
  const missing = openSnapshot(getStorage);

  expect(missing.kind).toBe('missing');
  expect(storage.getItem).toHaveBeenCalledWith(SNAPSHOT_KEY);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(missing.save(snapshot)).toBe('saved');
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(storage.setItem).toHaveBeenCalledWith(SNAPSHOT_KEY, JSON.stringify(snapshot));
  expect(openSnapshot(getStorage)).toMatchObject({ kind: 'valid', snapshot });
  expect(storage.setItem).toHaveBeenCalledTimes(1);
});

/** FEAT-006 / TASK-003 / AC-005: Treats a blocked storage getter as unavailable. */
test('allows callers to attempt a save even when obtaining storage throws', () => {
  const getStorage = jest.fn(() => { throw new DOMException('Blocked', 'SecurityError'); });

  const adapter = openSnapshot(getStorage);

  expect(adapter.kind).toBe('unavailable');
  expect(adapter.save(seedSnapshot(afterMidnight))).toBe('unavailable');
  expect(getStorage).toHaveBeenCalledTimes(1);
});

/** FEAT-006 / TASK-003 / AC-005: Rejects unreadable bytes without replacing them. */
test.each([
  { reason: 'malformed JSON', encode: () => ' {not JSON}\n' },
  { reason: 'wrong structure', encode: (snapshot) => JSON.stringify({ ...snapshot, targets: [] }) },
  {
    reason: 'unsupported version',
    encode: (snapshot) => `\n${JSON.stringify({ ...snapshot, version: SNAPSHOT_VERSION + 1 })} `,
  },
])('makes saves a no-op for $reason', ({ encode }) => {
  const snapshot = seedSnapshot(afterMidnight);
  const bytes = encode(snapshot);
  const storage = memoryStorage(bytes);
  const getStorage = () => storage;
  const adapter = openSnapshot(getStorage);

  expect(adapter.kind).toBe('invalid');
  expect(adapter).not.toHaveProperty('snapshot');
  expect(adapter.save(snapshot)).toBe('invalid');
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.removeItem).not.toHaveBeenCalled();
  expect(storage.getItem(SNAPSHOT_KEY)).toBe(bytes);
});

/** FEAT-006 / TASK-003 / AC-005: Classifies denied and quota writes without losing the last save. */
test.each(['SecurityError', 'QuotaExceededError'])('returns save-failed for %s', (errorName) => {
  const initial = { ...seedSnapshot(afterMidnight), theme: 'light' };
  const bytes = `\n${JSON.stringify(initial)} `;
  const storage = memoryStorage(bytes);
  storage.setItem.mockImplementation(() => { throw new DOMException('Cannot write', errorName); });
  const getStorage = () => storage;
  const adapter = openSnapshot(getStorage);
  const replacement = { ...initial, theme: 'dark' };

  expect(adapter.kind).toBe('valid');
  expect(adapter.save(replacement)).toBe('save-failed');
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(storage.setItem).toHaveBeenCalledWith(SNAPSHOT_KEY, JSON.stringify(replacement));
  expect(storage.getItem(SNAPSHOT_KEY)).toBe(bytes);
  expect(openSnapshot(getStorage)).toMatchObject({ kind: 'valid', snapshot: initial });
});
