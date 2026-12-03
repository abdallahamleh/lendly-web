import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { GoogleSignInButton } from '../google-sign-in-button/google-sign-in-button';
import { returnUrlOrHome } from '../../../core/utils/return-url';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { focusFirstInvalid } from '../../../core/utils/focus';
import { EMAIL_PATTERN } from '../../../core/utils/text-validators';
import { TOO_MANY_ATTEMPTS_MESSAGE } from '../../../core/utils/error-messages';

const VERIFICATION_EMAIL_SENT_MESSAGE = "We've sent a verification email — check your inbox.";

@Component({
  selector: 'app-register-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    GoogleSignInButton,
  ],
  templateUrl: './register-page.html',
})
export class RegisterPage {
  protected readonly AppRoutes = AppRoutes;

  private fb = inject(FormBuilder);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private auth = inject(Auth);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private alert = inject(Alert);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.pattern(EMAIL_PATTERN)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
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

    this.auth.register(email, password).subscribe({
      next: () => {
        this.submitting.set(false);
        this.alert.show(VERIFICATION_EMAIL_SENT_MESSAGE, AlertType.Info);
        this.router.navigateByUrl(
          returnUrlOrHome(this.route.snapshot.queryParamMap.get('returnUrl')),
        );
      },
      error: (err: { status?: number }) => {
        this.submitting.set(false);
        if (err.status === 429) {
          this.errorMessage.set(TOO_MANY_ATTEMPTS_MESSAGE);
        } else if (err.status === 409) {
          this.errorMessage.set('Could not create your account. That email may already be in use.');
        } else {
          this.errorMessage.set('Could not create your account. Please try again.');
        }
      },
    });
  }
}
