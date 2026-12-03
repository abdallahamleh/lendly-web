import { Component, ElementRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Auth } from '../../../core/services/auth';
import { GoogleSignInButton } from '../google-sign-in-button/google-sign-in-button';
import { returnUrlOrHome } from '../../../core/utils/return-url';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { focusFirstInvalid } from '../../../core/utils/focus';
import {
  NETWORK_ERROR_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
} from '../../../core/utils/error-messages';

const ACCOUNT_BLOCKED_MESSAGE = 'This account is blocked. Contact Lendly support.';

@Component({
  selector: 'app-login-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    GoogleSignInButton,
  ],
  templateUrl: './login-page.html',
})
export class LoginPage {
  protected readonly AppRoutes = AppRoutes;

  private fb = inject(FormBuilder);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private auth = inject(Auth);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  errorMessage = signal<string | null>(null);
  submitting = signal(false);

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }

    this.errorMessage.set(null);
    this.submitting.set(true);
    const { email, password } = this.form.getRawValue();

    this.auth.login(email, password).subscribe({
      next: () => {
        this.submitting.set(false);
        this.navigateAfterAuth();
      },
      error: (err: { status?: number }) => {
        this.submitting.set(false);
        if (!err.status) {
          this.errorMessage.set(NETWORK_ERROR_MESSAGE);
        } else if (err.status === 429) {
          this.errorMessage.set(TOO_MANY_ATTEMPTS_MESSAGE);
        } else if (
          err instanceof HttpErrorResponse &&
          err.error?.code === ApiErrorCode.AccountBlocked
        ) {
          this.errorMessage.set(apiErrorMessage(err, ACCOUNT_BLOCKED_MESSAGE));
        } else if (err.status >= 500) {
          this.errorMessage.set('Something went wrong. Please try again.');
        } else {
          this.errorMessage.set('Incorrect email or password.');
        }
      },
    });
  }

  private navigateAfterAuth(): void {
    this.router.navigateByUrl(returnUrlOrHome(this.route.snapshot.queryParamMap.get('returnUrl')));
  }
}
