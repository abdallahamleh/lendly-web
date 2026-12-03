import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { focusElement, focusFirstInvalid } from '../../../core/utils/focus';
import { EMAIL_PATTERN } from '../../../core/utils/text-validators';

@Component({
  selector: 'app-forgot-password-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
  ],
  templateUrl: './forgot-password-page.html',
})
export class ForgotPasswordPage {
  protected readonly AppRoutes = AppRoutes;

  private fb = inject(FormBuilder);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);
  private auth = inject(Auth);
  private alert = inject(Alert);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.pattern(EMAIL_PATTERN)]],
  });

  submitted = signal(false);
  submitting = signal(false);

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }

    this.submitting.set(true);
    const { email } = this.form.getRawValue();
    this.auth.forgotPassword(email).subscribe({
      // Same confirmation whether or not the email exists (no account enumeration);
      // a real failure still shows an error.
      next: () => {
        this.submitting.set(false);
        this.submitted.set(true);
        // The form (and its focused button) is replaced: move focus to the confirmation heading.
        afterNextRender(() => focusElement(this.host.nativeElement.querySelector('h1')), {
          injector: this.injector,
        });
      },
      error: () => {
        this.submitting.set(false);
        this.alert.show('Could not send the reset link. Please try again.', AlertType.Error);
      },
    });
  }
}
