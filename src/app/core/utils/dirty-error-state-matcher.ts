import type { AbstractControl, FormGroupDirective, NgForm } from '@angular/forms';
import type { ErrorStateMatcher } from '@angular/material/core';

// Shows a field's error once typed into, not only after blur: with the submit
// button disabled while invalid, "touched" may never happen.
export class DirtyErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(
    control: AbstractControl | null,
    _form: FormGroupDirective | NgForm | null,
  ): boolean {
    return !!control && control.invalid && (control.dirty || control.touched);
  }
}
