const dateOptions = { year: 'numeric', month: 'short', day: 'numeric' };
const localDate = new Intl.DateTimeFormat('en-US', dateOptions);
const utcDate = new Intl.DateTimeFormat('en-US', { ...dateOptions, timeZone: 'UTC' });
const utcTime = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC',
});
const minutes = new Intl.NumberFormat('en-US', { style: 'unit', unit: 'minute' });
const seconds = new Intl.NumberFormat('en-US', { style: 'unit', unit: 'second' });

export function date(value) {
  if (typeof value === 'string') {
    return utcDate.format(new Date(`${value}T00:00:00Z`));
  }

  return localDate.format(value);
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
