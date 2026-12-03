import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { returnUrlOrHome } from '../../../core/utils/return-url';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { normalizePhone, phoneValidator } from '../../../core/utils/phone';
import { notBlankValidator } from '../../../core/utils/text-validators';
import { focusFirstInvalid } from '../../../core/utils/focus';

@Component({
  selector: 'app-onboarding-page',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    RouterLink,
  ],
  templateUrl: './onboarding-page.html',
})
export class OnboardingPage {
  private fb = inject(FormBuilder);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private auth = inject(Auth);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private alert = inject(Alert);

  protected readonly AppRoutes = AppRoutes;

  form = this.fb.nonNullable.group({
    name: [
      this.auth.currentUser()?.name ?? '',
      [Validators.required, notBlankValidator, Validators.maxLength(100)],
    ],
    isLender: [false],
    phoneNumber: ['+420', [Validators.required, phoneValidator]],
    tosAccepted: [false, Validators.requiredTrue],
  });

  submitting = signal(false);

  protected tosInvalid(): boolean {
    const control = this.form.controls.tosAccepted;
    return control.invalid && control.touched;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }

    this.submitting.set(true);
    const { name, isLender, phoneNumber, tosAccepted } = this.form.getRawValue();

    this.auth
      .completeOnboarding(name, isLender, normalizePhone(phoneNumber), tosAccepted)
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.router.navigateByUrl(
            returnUrlOrHome(this.route.snapshot.queryParamMap.get('returnUrl')),
          );
        },
        error: () => {
          this.submitting.set(false);
          this.alert.show(
            'Could not save your details. Please check them and try again.',
            AlertType.Error,
          );
        },
      });
  }
}
