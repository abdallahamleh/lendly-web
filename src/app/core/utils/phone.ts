import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

// The backend accepts "+" then 9–15 digits; people type numbers with spaces,
// so spaces are dropped before checking and before sending.
const PHONE_PATTERN = /^\+\d{9,15}$/;

export function normalizePhone(value: string): string {
  return value.replace(/\s+/g, '');
}

export const phoneValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = typeof control.value === 'string' ? normalizePhone(control.value) : '';
  return value === '' || PHONE_PATTERN.test(value) ? null : { pattern: true };
};
