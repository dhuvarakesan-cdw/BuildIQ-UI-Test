import { useSyncExternalStore } from 'react';
import { isSnapshot, openSnapshot, seedSnapshot } from './snapshot.js';

const WARNINGS = {
  saved: null,
  unavailable: 'Browser storage is unavailable. Changes are only kept on this page.',
  invalid: 'Saved data could not be read and was left untouched. Changes are temporary.',
  'save-failed': 'Changes could not be saved and may not survive a reload.',
};

const CHANGE_FIELDS = ['snapshot', 'sessionStatus', 'summary', 'freshUnlockIds'];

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

function reduceAppAction({ snapshot }, action) {
  switch (action.type) {
    case 'set-theme':
      return action.theme === snapshot.theme ? {} : { snapshot: { ...snapshot, theme: action.theme } };
    case 'set-targets':
      return { snapshot: { ...snapshot, targets: action.targets } };
    case 'append-manual-activity':
      if (action.entry?.source !== 'manual') return null;
      return { snapshot: { ...snapshot, ledger: [...snapshot.ledger, action.entry] } };
    default:
      return null;
  }
}

function isStoreState({ snapshot, sessionStatus, summary, freshUnlockIds }) {
  return isSnapshot(snapshot)
    && (snapshot.checkpoint === null ? sessionStatus === null
      : sessionStatus === 'paused' || sessionStatus === 'running')
    && (summary === null || (typeof summary === 'object' && !Array.isArray(summary)))
    && Array.isArray(freshUnlockIds)
    && Array.from(freshUnlockIds).every((id) => snapshot.earnedBadgeIds.includes(id))
    && new Set(freshUnlockIds).size === freshUnlockIds.length;
}

export function createAppStore({
  getStorage = () => window.localStorage,
  now = () => new Date(),
} = {}) {
  const adapter = openSnapshot(getStorage);
  const copies = new WeakMap();
  const snapshot = immutableCopy(adapter.snapshot ?? seedSnapshot(now()), copies);
  const initialStatus = adapter.kind === 'valid' ? 'saved' : adapter.save(snapshot);
  const listeners = new Set();
  let state = Object.freeze({
    snapshot,
    sessionStatus: snapshot.checkpoint === null ? null : 'paused',
    summary: null,
    freshUnlockIds: Object.freeze([]),
    persistence: persistence(initialStatus),
  });

  function getState() {
    return state;
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }

  function dispatch(action, reduce = reduceAppAction) {
    const rejected = { ok: false, error: 'invalid-action', persistence: state.persistence };
    if (!action || typeof action.type !== 'string' || !action.type.trim()) return rejected;

    let next;
    try {
      const change = reduce(state, action);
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
    state = Object.freeze(next);
    const result = { ok: true, persistence: state.persistence };
    Array.from(listeners).forEach((listener) => listener());
    return result;
  }

  return { getState, subscribe, dispatch };
}

export const appStore = createAppStore();

export function useAppState(store = appStore) {
  return useSyncExternalStore(store.subscribe, store.getState);
}
