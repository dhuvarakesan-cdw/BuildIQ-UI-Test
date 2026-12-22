import { badgeCatalog } from '../content/badges.js';

function measureUserActivity(ledger) {
  const totals = { exerciseMs: 0, guidedSessions: 0, manualSteps: 0 };

  ledger.forEach(({ source, durationMs, steps }) => {
    if ((source !== 'manual' && source !== 'session') || !(durationMs > 0)) return;

    totals.exerciseMs += durationMs;
    if (source === 'manual') {
      totals.manualSteps += steps ?? 0;
    } else {
      totals.guidedSessions += 1;
    }
  });

  return totals;
}

function lockedProgress({ ledger, earnedBadgeIds }, definitions) {
  const earned = new Set(earnedBadgeIds);
  const totals = measureUserActivity(ledger);

  return definitions
    .filter((badge) => !badge.sample && badge.rule && !earned.has(badge.id))
    .sort((first, second) => first.rule.order - second.rule.order)
    .map((badge) => {
      const { metric, threshold, unit } = badge.rule;
      const value = totals[metric];
      return { badge, value, threshold, unit, ratio: Math.min(value / threshold, 1) };
    });
}

export function selectNextBadge(snapshot, definitions = badgeCatalog) {
  return lockedProgress(snapshot, definitions)[0] ?? null;
}

export function evaluateBadgeUnlocks(snapshot, definitions = badgeCatalog) {
  return lockedProgress(snapshot, definitions)
    .filter(({ value, threshold }) => value >= threshold)
    .map(({ badge }) => badge.id);
}
