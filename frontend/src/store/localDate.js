const DATE_KEY = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;

function monthLength(year, month) {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export function isLocalDateKey(value) {
  if (typeof value !== 'string' || value.length !== 10) return false;
  const parts = DATE_KEY.exec(value);
  if (!parts) return false;
  const [year, month, day] = parts.slice(1).map(Number);
  return year >= 1 && day >= 1 && day <= monthLength(year, month);
}

export function localDateKey(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const key = `${year}-${month}-${day}`;
  if (!isLocalDateKey(key)) throw new RangeError('Invalid local date');
  return key;
}

export function addLocalDays(key, offset) {
  if (!isLocalDateKey(key) || !Number.isSafeInteger(offset)) {
    throw new RangeError('Expected a local date key and a whole-day offset');
  }
  let [year, month, day] = key.split('-').map(Number);
  day += offset;
  while (day < 1) {
    month -= 1;
    if (month === 0) {
      year -= 1;
      month = 12;
    }
    if (year < 1) throw new RangeError('Local date is out of range');
    day += monthLength(year, month);
  }
  while (day > monthLength(year, month)) {
    day -= monthLength(year, month);
    month += 1;
    if (month === 13) {
      year += 1;
      month = 1;
    }
    if (year > 9999) throw new RangeError('Local date is out of range');
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
