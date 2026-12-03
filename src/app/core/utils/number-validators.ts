import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

// Whole numbers only (the API takes integers). Empty passes; add Validators.required for that.
export const integerValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = control.value;
  if (value === null || value === '') return null;
  return Number.isInteger(Number(value)) ? null : { notInteger: true };
};
