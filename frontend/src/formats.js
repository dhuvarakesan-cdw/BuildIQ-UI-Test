const dateOptions = { year: 'numeric', month: 'short', day: 'numeric' };
const localDate = new Intl.DateTimeFormat('en-US', dateOptions);
const utcDate = new Intl.DateTimeFormat('en-US', { ...dateOptions, timeZone: 'UTC' });
const utcTime = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC',
});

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
