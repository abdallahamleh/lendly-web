import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, FormGroupDirective, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { Connect } from '../../../core/services/connect';
import { PacketaPicker } from '../../../shared/packeta-picker/packeta-picker';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import type { ConnectStatus } from '../../../core/interfaces/connect.interface';
import type { PacketaPickupPoint } from '../../../core/interfaces/packeta.interface';
import { normalizePhone, phoneValidator } from '../../../core/utils/phone';
import { notBlankValidator, passwordsMatchValidator } from '../../../core/utils/text-validators';
import { TOO_MANY_ATTEMPTS_MESSAGE } from '../../../core/utils/error-messages';
import { focusFirstInvalid } from '../../../core/utils/focus';

@Component({
  selector: 'app-settings-page',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    MatProgressBarModule,
    PacketaPicker,
  ],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})
export class SettingsPage implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private alert = inject(Alert);
  private connect = inject(Connect);

  private profileFormEl = viewChild<ElementRef<HTMLElement>>('profileFormEl');
  private passwordFormEl = viewChild<ElementRef<HTMLElement>>('passwordFormEl');
  // Reset through the directive too, so the form leaves its "submitted" state and the
  // cleared fields aren't shown as errors.
  private passwordFormDir = viewChild('passwordFormEl', { read: FormGroupDirective });

  protected readonly AuthProvider = AuthProvider;
  protected readonly currentUser = this.auth.currentUser;

  profileForm = this.fb.nonNullable.group({
    name: [
      this.auth.currentUser()?.name ?? '',
      [Validators.required, notBlankValidator, Validators.maxLength(100)],
    ],
    phoneNumber: [
      this.auth.currentUser()?.phoneNumber ?? '',
      [Validators.required, phoneValidator],
    ],
  });

  passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatchValidator },
  );

  profileSubmitting = signal(false);
  passwordSubmitting = signal(false);
  passwordErrorMessage = signal<string | null>(null);
  resendSubmitting = signal(false);
  becomeLenderSubmitting = signal(false);

  payoutStatus = signal<ConnectStatus | null>(null);
  payoutStatusLoading = signal(false);
  payoutStatusError = signal(false);
  payoutSubmitting = signal(false);

  protected readonly packetaDefaultPickupPointId = computed(
    () => this.currentUser()?.packetaDefaultPickupPointId ?? null,
  );
  protected readonly packetaDefaultPickupPointName = computed(
    () => this.currentUser()?.packetaDefaultPickupPointName ?? null,
  );
  // The picker's value; reset to the saved Z-BOX when saving a new one fails.
  protected readonly returnZboxId = linkedSignal(() => this.packetaDefaultPickupPointId());

  protected readonly emailUnverified = computed(() => !this.currentUser()?.emailVerified);

  ngOnInit(): void {
    // The email may have been verified, or the name/phone changed, in another tab; refresh so
    // the page shows the server's values. Fields the user has already edited are kept.
    this.auth.refreshCurrentUser().subscribe((user) => {
      if (!user) return;
      const { name, phoneNumber } = this.profileForm.controls;
      if (!name.dirty) name.setValue(user.name ?? '');
      if (!phoneNumber.dirty) phoneNumber.setValue(user.phoneNumber ?? '');
    });

    if (this.currentUser()?.isLender) {
      this.loadPayoutStatus();
    }
  }

  loadPayoutStatus(): void {
    this.payoutStatusLoading.set(true);
    this.payoutStatusError.set(false);
    this.connect.getStatus().subscribe({
      next: (status) => {
        this.payoutStatusLoading.set(false);
        this.payoutStatus.set(status);
      },
      error: () => {
        this.payoutStatusLoading.set(false);
        this.payoutStatusError.set(true);
      },
    });
  }

  setDefaultPickupPoint(point: PacketaPickupPoint): void {
    this.auth.setDefaultPickupPoint(point.id, point.name).subscribe({
      error: () => {
        this.returnZboxId.set(this.packetaDefaultPickupPointId());
        this.alert.show('Could not set your return Z-BOX. Please try again.', AlertType.Error);
      },
    });
  }

  startPayoutOnboarding(): void {
    if (this.emailUnverified()) return;

    this.payoutSubmitting.set(true);
    this.connect.startOnboarding().subscribe({ error: () => this.payoutSubmitting.set(false) });
  }

  submitProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      focusFirstInvalid(this.profileFormEl()?.nativeElement);
      return;
    }

    this.profileSubmitting.set(true);
    const { name, phoneNumber } = this.profileForm.getRawValue();

    this.auth.updateProfile(name, normalizePhone(phoneNumber)).subscribe({
      next: () => {
        this.profileSubmitting.set(false);
        this.alert.show('Details updated', AlertType.Success);
      },
      error: () => {
        this.profileSubmitting.set(false);
        this.alert.show(
          'Could not save your details. Please check them and try again.',
          AlertType.Error,
        );
      },
    });
  }

  submitPassword(): void {
    if (this.passwordForm.hasError('mismatch')) {
      this.passwordForm.markAllAsTouched();
      this.passwordErrorMessage.set('Passwords do not match.');
      return;
    }
    this.passwordErrorMessage.set(null);

    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      focusFirstInvalid(this.passwordFormEl()?.nativeElement);
      return;
    }

    this.passwordSubmitting.set(true);
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();

    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: (res) => {
        this.passwordSubmitting.set(false);
        this.alert.show(res.message, AlertType.Success);
        const empty = { currentPassword: '', newPassword: '', confirmPassword: '' };
        const dir = this.passwordFormDir();
        if (dir) dir.resetForm(empty);
        else this.passwordForm.reset(empty);
      },
      error: (err: unknown) => {
        this.passwordSubmitting.set(false);
        const code = err instanceof HttpErrorResponse ? err.error?.code : undefined;
        const status = err instanceof HttpErrorResponse ? err.status : undefined;
        if (code === ApiErrorCode.CurrentPasswordIncorrect) {
          this.passwordErrorMessage.set('Current password is incorrect.');
        } else if (code === ApiErrorCode.NoPasswordSet) {
          this.passwordErrorMessage.set("This account doesn't have a password set.");
        } else if (status === 429) {
          this.passwordErrorMessage.set(TOO_MANY_ATTEMPTS_MESSAGE);
        } else {
          this.passwordErrorMessage.set('Could not change your password. Please try again.');
        }
      },
    });
  }

  resendVerification(): void {
    this.resendSubmitting.set(true);
    this.auth.resendVerificationEmail().subscribe({
      next: (res) => {
        this.resendSubmitting.set(false);
        this.alert.show(res.message, AlertType.Success);
      },
      error: () => {
        this.resendSubmitting.set(false);
        this.alert.show(
          'Could not send the verification email. Please try again.',
          AlertType.Error,
        );
      },
    });
  }

  becomeLender(): void {
    this.becomeLenderSubmitting.set(true);
    this.auth.becomeLender().subscribe({
      next: () => {
        this.becomeLenderSubmitting.set(false);
        this.alert.show(
          'You are now a lender. Set up payouts next to start listing.',
          AlertType.Success,
        );
      },
      error: (err: unknown) => {
        this.becomeLenderSubmitting.set(false);
        this.alert.show(
          apiErrorMessage(err, 'Could not make you a lender. Please try again.'),
          AlertType.Error,
        );
      },
    });
  }
}
