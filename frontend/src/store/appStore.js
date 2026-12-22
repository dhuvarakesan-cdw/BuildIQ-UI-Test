import { useSyncExternalStore } from 'react';
import { validateManualActivity, validateManualEntry, validateTargets } from '../domain/activity.js';
import { evaluateBadgeUnlocks } from '../domain/achievements.js';
import {
  connectSessionController,
  isSessionAction,
  reduceSessionAction,
} from '../session/sessionController.js';
import { localDateKey } from './localDate.js';
import { isSnapshot, openSnapshot, seedSnapshot } from './snapshot.js';

const WARNINGS = {
  saved: null,
  unavailable: 'Browser storage is unavailable. Changes are only kept on this page.',
  invalid: 'Saved data could not be read and was left untouched. Changes are temporary.',
  'save-failed': 'Changes could not be saved and may not survive a reload.',
};

const CHANGE_FIELDS = [
  'snapshot', 'sessionStatus', 'sessionTiming', 'endConfirmation', 'summary', 'freshUnlockIds',
];

const monotonicNow = () => performance.now();

function persistence(status) {
  return Object.freeze({ status, warning: WARNINGS[status] });
}

function immutableCopy(value, copies) {
  if (value === null || typeof value !== 'object') return value;
  if (copies.has(value)) return copies.get(value);

  const copy = Array.isArray(value) ? value.map((item) => immutableCopy(item, copies))
    : Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key, immutableCopy(item, copies),
    ]));
  Object.freeze(copy);
  copies.set(copy, copy);
  return copy;
}

function nextManualId(ledger, date) {
  const ids = new Set(ledger.map(({ id }) => id));
  let sequence = ledger.length + 1;
  while (ids.has(`manual:${date}:${sequence}`)) sequence += 1;
  return `manual:${date}:${sequence}`;
}

function appendLedgerEntry(snapshot, entry, { evaluateBadges, copies }) {
  const { ledger, earnedBadgeIds } = snapshot;
  const nextLedger = immutableCopy([...ledger, entry], copies);
  const newBadgeIds = evaluateBadges?.({ ledger: nextLedger, earnedBadgeIds, date: entry.date }) ?? [];
  const freshUnlockIds = [...new Set(newBadgeIds)].filter((id) => !earnedBadgeIds.includes(id));
  const nextSnapshot = { ...snapshot, ledger: nextLedger };
  if (freshUnlockIds.length === 0) return { snapshot: nextSnapshot, freshUnlockIds };
  return {
    snapshot: { ...nextSnapshot, earnedBadgeIds: [...earnedBadgeIds, ...freshUnlockIds] },
    freshUnlockIds,
  };
}

function appendManualActivity(snapshot, action, options) {
  const { now } = options;
  const date = localDateKey(now());
  const { ledger } = snapshot;
  const isForm = !Object.hasOwn(action, 'entry');
  const { value, fieldErrors } = isForm
    ? validateManualActivity(action.activity) : validateManualEntry(action.entry, date);
  if (fieldErrors) return { fieldErrors };

  const entry = isForm
    ? { ...value, date, source: 'manual', id: nextManualId(ledger, date) } : value;
  if (ledger.some(({ id }) => id === entry.id)) {
    return { fieldErrors: { id: 'Activity is already recorded.' } };
  }
  return { change: appendLedgerEntry(snapshot, entry, options) };
}

function finalizeSession(snapshot, checkpoint, activeMs, outcome, options) {
  const { sessionId, workoutId } = checkpoint;
  if (snapshot.ledger.some((entry) => entry.sessionId === sessionId)) {
    return { error: 'stale-session' };
  }
  const date = localDateKey(options.now());
  const durationMs = activeMs > 0 ? Math.max(1, Math.round(activeMs)) : 0;
  const cleared = { ...snapshot, checkpoint: null };
  let facts = { snapshot: cleared };
  if (durationMs > 0) {
    const ids = new Set(snapshot.ledger.map(({ id }) => id));
    let id = `session:${sessionId}`;
    while (ids.has(id)) id = `session:${id}`;
    facts = appendLedgerEntry(cleared, {
      id, sessionId, workoutId, date, durationMs, source: 'session',
    }, options);
  }
  return {
    change: {
      ...facts,
      sessionStatus: null,
      sessionTiming: null,
      endConfirmation: null,
      freshUnlockIds: facts.freshUnlockIds ?? [],
      summary: { sessionId, workoutId, date, activeMs: durationMs, outcome },
    },
  };
}

function reduceAppAction({ snapshot }, action, options) {
  switch (action.type) {
    case 'set-theme':
      return { change: action.theme === snapshot.theme
        ? {} : { snapshot: { ...snapshot, theme: action.theme } } };
    case 'set-targets': {
      const { value, fieldErrors } = validateTargets(action.targets);
      return fieldErrors ? { fieldErrors } : { change: { snapshot: { ...snapshot, targets: value } } };
    }
    case 'append-manual-activity':
      return appendManualActivity(snapshot, action, options);
    default:
      return {};
  }
}

function isStoreState({ snapshot, sessionStatus, endConfirmation, summary, freshUnlockIds }) {
  return isSnapshot(snapshot)
    && (snapshot.checkpoint === null ? sessionStatus === null
      : sessionStatus === 'paused' || sessionStatus === 'running')
    && (endConfirmation === undefined || endConfirmation === null
      || (sessionStatus === 'paused'
        && (endConfirmation === 'paused' || endConfirmation === 'running')))
    && (summary === null || (typeof summary === 'object' && !Array.isArray(summary)))
    && Array.isArray(freshUnlockIds)
    && Array.from(freshUnlockIds).every((id) => snapshot.earnedBadgeIds.includes(id))
    && new Set(freshUnlockIds).size === freshUnlockIds.length;
}

export function createAppStore({
  getStorage = () => window.localStorage,
  now = () => new Date(),
  evaluateBadges = evaluateBadgeUnlocks,
  monotonicNow: readClock = monotonicNow,
  createSessionId = () => crypto.randomUUID(),
  isHidden = () => typeof document !== 'undefined' && document.hidden,
} = {}) {
  const adapter = openSnapshot(getStorage);
  const copies = new WeakMap();
  const snapshot = immutableCopy(adapter.snapshot ?? seedSnapshot(now()), copies);
  const usedSessionIds = new Set(snapshot.ledger.filter((entry) => entry.source === 'session')
    .map(({ sessionId }) => sessionId));
  if (snapshot.checkpoint) usedSessionIds.add(snapshot.checkpoint.sessionId);
  const ledgerOptions = { now, evaluateBadges, copies };
  const sessionOptions = {
    monotonicNow: readClock, createSessionId, isHidden, usedSessionIds,
    finalize: (current, checkpoint, activeMs, outcome) => (
      finalizeSession(current, checkpoint, activeMs, outcome, ledgerOptions)
    ),
  };
  const initialStatus = adapter.kind === 'valid' ? 'saved' : adapter.save(snapshot);
  const listeners = new Set();
  let state = Object.freeze({
    snapshot,
    sessionStatus: snapshot.checkpoint === null ? null : 'paused',
    summary: null,
    freshUnlockIds: immutableCopy([], copies),
    persistence: persistence(initialStatus),
  });

  function getState() {
    return state;
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }

  function dispatch(action, reduce) {
    const rejected = { ok: false, error: 'invalid-action', persistence: state.persistence };
    if (!action || typeof action.type !== 'string' || !action.type.trim()) return rejected;

    let next;
    try {
      let result;
      if (reduce !== undefined) {
        result = { change: reduce(state, action) };
      } else if (isSessionAction(action.type)) {
        result = reduceSessionAction(state, action, sessionOptions);
      } else {
        result = reduceAppAction(state, action, ledgerOptions);
      }
      const { change, fieldErrors, error } = result;
      if (error) return { ...rejected, error };
      if (fieldErrors) return { ...rejected, fieldErrors };
      if (!change || typeof change !== 'object' || Array.isArray(change)
        || Reflect.ownKeys(change).some((key) => !CHANGE_FIELDS.includes(key))) return rejected;
      const candidate = { ...state, ...change };
      if (!isStoreState(candidate) || candidate.snapshot.sampleAnchor !== state.snapshot.sampleAnchor
        || candidate.snapshot.sampleRows !== state.snapshot.sampleRows) return rejected;
      if (CHANGE_FIELDS.every((key) => candidate[key] === state[key])) {
        return { ok: true, persistence: state.persistence };
      }
      next = {
        ...candidate,
        ...(candidate.sessionTiming && { sessionTiming: immutableCopy(candidate.sessionTiming, copies) }),
        snapshot: immutableCopy(candidate.snapshot, copies),
        summary: immutableCopy(candidate.summary, copies),
        freshUnlockIds: immutableCopy(candidate.freshUnlockIds, copies),
      };
    } catch {
      return rejected;
    }

    if (next.snapshot !== state.snapshot) {
      next.persistence = persistence(adapter.save(next.snapshot));
    }
    if (next.snapshot.checkpoint) usedSessionIds.add(next.snapshot.checkpoint.sessionId);
    state = Object.freeze(next);
    const result = { ok: true, persistence: state.persistence };
    Array.from(listeners).forEach((listener) => listener());
    return result;
  }

  const store = { getState, subscribe, dispatch, connectSessionBrowser };

  function connectSessionBrowser(browserWindow, browserDocument) {
    return connectSessionController(store, { browserWindow, browserDocument, monotonicNow: readClock });
  }

  return store;
}

export const appStore = createAppStore();

export function useAppState(store = appStore) {
  return useSyncExternalStore(store.subscribe, store.getState);
}
