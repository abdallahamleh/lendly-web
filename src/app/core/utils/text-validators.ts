import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

// Something@something.tld, on top of Validators.email (which accepts "a@b").
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Fails whitespace-only text (the API trims it to empty). Empty passes; add Validators.required for that.
export const notBlankValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = control.value;
  if (value === null || value === '') return null;
  return String(value).trim() === '' ? { blank: true } : null;
};

// Group validator: `mismatch` when newPassword and confirmPassword differ.
export function passwordsMatchValidator(group: {
  value: { newPassword?: string; confirmPassword?: string };
}): ValidationErrors | null {
  return group.value.newPassword === group.value.confirmPassword ? null : { mismatch: true };
}
