import { HttpErrorResponse } from '@angular/common/http';

// The API's `{ error }` message when there is one, else the fallback.
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse && typeof err.error?.error === 'string') {
    return err.error.error;
  }
  return fallback;
}
