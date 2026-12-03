import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Auth } from '../../../core/services/auth';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { focusElement, focusFirstInvalid } from '../../../core/utils/focus';
import { passwordsMatchValidator } from '../../../core/utils/text-validators';
import {
  NETWORK_ERROR_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
} from '../../../core/utils/error-messages';

@Component({
  selector: 'app-reset-password-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
  ],
  templateUrl: './reset-password-page.html',
})
export class ResetPasswordPage {
  protected readonly AppRoutes = AppRoutes;

  private fb = inject(FormBuilder);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);
  private auth = inject(Auth);
  private route = inject(ActivatedRoute);

  token = this.route.snapshot.queryParamMap.get('token') ?? '';

  form = this.fb.nonNullable.group(
    {
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatchValidator },
  );

  submitted = signal(false);
  errorMessage = signal<string | null>(null);
  submitting = signal(false);

  submit(): void {
    if (this.form.hasError('mismatch')) {
      this.form.markAllAsTouched();
      this.errorMessage.set('Passwords do not match.');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }

    this.errorMessage.set(null);
    this.submitting.set(true);
    const { newPassword } = this.form.getRawValue();

    this.auth.resetPassword(this.token, newPassword).subscribe({
      next: () => {
        this.submitting.set(false);
        this.submitted.set(true);
        // The form (and its focused button) is replaced: move focus to the confirmation heading.
        afterNextRender(() => focusElement(this.host.nativeElement.querySelector('h1')), {
          injector: this.injector,
        });
      },
      error: (err: { status?: number }) => {
        this.submitting.set(false);
        if (!err.status) {
          this.errorMessage.set(NETWORK_ERROR_MESSAGE);
        } else if (err.status === 429) {
          this.errorMessage.set(TOO_MANY_ATTEMPTS_MESSAGE);
        } else {
          this.errorMessage.set('This reset link is invalid or has expired.');
        }
      },
    });
  }
}
