import { formatDateTime } from './date-format';

// The line on a rented-out listing, with the due-back time when there is one.
export function outLabel(dueAt: string | null): string {
  return dueAt ? `Out — due back ${formatDateTime(dueAt)}` : 'Out';
}
