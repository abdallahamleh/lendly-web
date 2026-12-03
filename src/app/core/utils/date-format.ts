const PRAGUE_TIME_ZONE = 'Europe/Prague';
// Three-letter months ("Sep", not en-GB's "Sept"), so every date reads like `7 Nov 2026`.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// An ISO timestamp as `7 Nov 2026, 21:47`, shown in Europe/Prague time (same date style as formatCalendarDate).
export function formatDateTime(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: PRAGUE_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));

  const get = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  // `day` can come back zero-padded on some ICU builds; strip that explicitly.
  return `${Number(get('day'))} ${MONTHS[Number(get('month')) - 1]} ${get('year')}, ${get('hour')}:${get('minute')}`;
}

/** `HH:mm` in Europe/Prague, for same-day times like a 10-minute window's end. */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: PRAGUE_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/** `October 2026` in Europe/Prague, for when a review was written. */
export function formatMonthYear(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: PRAGUE_TIME_ZONE,
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}

/** A `YYYY-MM-DD` calendar date (no time) as `5 Nov 2026`, without any time-zone shift. */
export function formatCalendarDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}
