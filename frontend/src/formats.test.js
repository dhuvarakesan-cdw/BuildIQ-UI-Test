import { expect, test } from '@jest/globals';
import { date, dateTime, period } from './formats.js';

/** FEAT-000 / TASK-003 / AC-004: Formats the digest's 2026 calendar date exactly. */
test('formats the 2026 calendar date', () => {
  expect(date('2026-01-04')).toBe('Jan 4, 2026');
});

/** FEAT-000 / TASK-003 / AC-004: Formats the digest's 2027 calendar date exactly. */
test('formats the 2027 calendar date', () => {
  expect(date('2027-01-04')).toBe('Jan 4, 2027');
});

/** FEAT-000 / TASK-003 / AC-004: Formats the digest's UTC timestamp exactly. */
test('formats the UTC timestamp', () => {
  expect(dateTime(1799055000000)).toBe('Jan 4, 2027, 9:30 AM UTC');
});

/** FEAT-000 / TASK-003 / AC-004: Formats the digest's quarter exactly. */
test('formats the first quarter of 2027', () => {
  expect(period([2027, 1])).toBe('Q1 2027');
});
