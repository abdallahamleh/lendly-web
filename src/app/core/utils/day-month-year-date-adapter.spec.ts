import { TestBed } from '@angular/core/testing';
import { MAT_DATE_LOCALE } from '@angular/material/core';
import { DayMonthYearDateAdapter } from './day-month-year-date-adapter';

describe('DayMonthYearDateAdapter', () => {
  let adapter: DayMonthYearDateAdapter;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [DayMonthYearDateAdapter, { provide: MAT_DATE_LOCALE, useValue: 'en-GB' }],
    });
    adapter = TestBed.inject(DayMonthYearDateAdapter);
  });

  it('reads typed text as day/month/year', () => {
    const date = adapter.parse('05/11/2026')!;
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 10, 5]);
  });

  it('accepts single digits, dots and dashes', () => {
    const date = adapter.parse('5.1.2027')!;
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2027, 0, 5]);
    expect(adapter.parse('5-1-2027')!.getDate()).toBe(5);
  });

  it('returns null for empty text', () => {
    expect(adapter.parse('')).toBeNull();
    expect(adapter.parse('   ')).toBeNull();
  });

  it('returns an invalid date for a day that does not exist', () => {
    expect(adapter.isValid(adapter.parse('31/02/2026')!)).toBe(false);
  });

  it('returns an invalid date for text in another format', () => {
    expect(adapter.isValid(adapter.parse('2026-11-05')!)).toBe(false);
    expect(adapter.isValid(adapter.parse('next friday')!)).toBe(false);
  });

  it('leaves non-text values to the native adapter', () => {
    const date = new Date(2026, 10, 5);
    expect(adapter.parse(date)!.getTime()).toBe(date.getTime());
    expect(adapter.parse(null)).toBeNull();
  });

  it('shows dates in the same day/month/year order', () => {
    expect(adapter.format(new Date(2026, 10, 5), {})).toBe('05/11/2026');
  });
});
