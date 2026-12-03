import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error-message';

describe('apiErrorMessage', () => {
  it('returns the backend message for an HttpErrorResponse with a string error.error', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: { error: 'Item is no longer available.' },
    });
    expect(apiErrorMessage(err, 'fallback')).toBe('Item is no longer available.');
  });

  it('returns the fallback when the HttpErrorResponse body has no error.error string', () => {
    const err = new HttpErrorResponse({ status: 500, error: {} });
    expect(apiErrorMessage(err, 'fallback')).toBe('fallback');
  });

  it('returns the fallback when error.error is not a string', () => {
    const err = new HttpErrorResponse({ status: 400, error: { error: { nested: true } } });
    expect(apiErrorMessage(err, 'fallback')).toBe('fallback');
  });

  it('returns the fallback for a non-HttpErrorResponse error', () => {
    expect(apiErrorMessage(new Error('boom'), 'fallback')).toBe('fallback');
  });

  it('returns the fallback for a nullish error', () => {
    expect(apiErrorMessage(null, 'fallback')).toBe('fallback');
    expect(apiErrorMessage(undefined, 'fallback')).toBe('fallback');
  });
});
