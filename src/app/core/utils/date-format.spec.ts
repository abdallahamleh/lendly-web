import { formatCalendarDate, formatDateTime, formatMonthYear, formatTime } from './date-format';

describe('formatDateTime', () => {
  it('formats a UTC timestamp in Europe/Prague (CEST, UTC+2)', () => {
    // 2026-09-25T20:26:30Z is 2026-09-25 22:26 in Prague (summer, UTC+2).
    expect(formatDateTime('2026-09-25T20:26:30.000Z')).toBe('25 Sep 2026, 22:26');
  });

  it('rolls over to the next Prague day when the UTC time is late enough', () => {
    // 2026-09-25T22:15:00Z is 2026-09-26 00:15 in Prague (summer, UTC+2).
    expect(formatDateTime('2026-09-25T22:15:00.000Z')).toBe('26 Sep 2026, 00:15');
  });
});

describe('formatTime', () => {
  it('formats as HH:mm in Europe/Prague', () => {
    expect(formatTime('2026-09-25T20:26:30.000Z')).toBe('22:26');
  });
});

describe('formatMonthYear', () => {
  it('formats as "Month yyyy" in Europe/Prague', () => {
    // 2026-09-30T22:30:00Z is already 1 October in Prague (UTC+2).
    expect(formatMonthYear('2026-09-30T22:30:00.000Z')).toBe('October 2026');
  });
});

describe('formatCalendarDate', () => {
  it('formats a YYYY-MM-DD calendar date as "d MMM yyyy", with no time-zone shift', () => {
    expect(formatCalendarDate('2026-11-05')).toBe('5 Nov 2026');
    expect(formatCalendarDate('2026-12-31')).toBe('31 Dec 2026');
  });
});
