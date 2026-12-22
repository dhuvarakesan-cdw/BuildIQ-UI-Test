const dateOptions = { year: 'numeric', month: 'short', day: 'numeric' };
const localDate = new Intl.DateTimeFormat('en-US', dateOptions);
const utcDate = new Intl.DateTimeFormat('en-US', { ...dateOptions, timeZone: 'UTC' });
const utcTime = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC',
});
const minutes = new Intl.NumberFormat('en-US', { style: 'unit', unit: 'minute' });
const seconds = new Intl.NumberFormat('en-US', { style: 'unit', unit: 'second' });
const shortLocalDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', timeZone: 'UTC',
});
const localWeekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const localDayNumber = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: 'UTC' });
const activityNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function calendarDate(key) {
  return new Date(`${key}T00:00:00Z`);
}

export function date(value) {
  if (typeof value === 'string') {
    return utcDate.format(calendarDate(value));
  }

  return localDate.format(value);
}

export function shortDate(key) {
  return shortLocalDate.format(calendarDate(key));
}

export function weekday(key) {
  return localWeekday.format(calendarDate(key));
}

export function dayOfMonth(key) {
  return localDayNumber.format(calendarDate(key));
}

export function dateRange(first, last) {
  return `${shortDate(first)}–${shortDate(last)}`;
}

export function dayWindow(length, trailing = false) {
  return `${trailing ? 'Last ' : ''}${length} days`;
}

export function formatActivityNumber(value) {
  return activityNumber.format(value);
}

export function dateTime(timestamp) {
  return `${utcDate.format(timestamp)}, ${utcTime.format(timestamp)} UTC`;
}

export function period([year, quarter]) {
  return `Q${quarter} ${year}`;
}

export function durationMinutes(durationMs) {
  return minutes.format(Math.max(1, Math.round(durationMs / 60_000)));
}

export function durationMinutesSeconds(durationMs) {
  const totalSeconds = Math.round(durationMs / 1_000);
  return `${minutes.format(Math.floor(totalSeconds / 60))} ${seconds.format(totalSeconds % 60)}`;
}

export function countdown(durationMs) {
  const totalSeconds = Math.ceil(durationMs / 1_000);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

export function activeDuration(durationMs) {
  const wholeMinutes = Math.floor(durationMs / 60_000);
  const remainingSeconds = (durationMs % 60_000) / 1_000;
  return wholeMinutes > 0
    ? `${minutes.format(wholeMinutes)} ${seconds.format(remainingSeconds)}`
    : seconds.format(remainingSeconds);
}
