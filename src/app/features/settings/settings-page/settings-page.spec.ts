import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { By } from '@angular/platform-browser';
import { SettingsPage } from './settings-page';
import { PacketaPicker } from '../../../shared/packeta-picker/packeta-picker';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { Connect } from '../../../core/services/connect';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import type { User } from '../../../core/interfaces/user.interface';
import type { ConnectStatus } from '../../../core/interfaces/connect.interface';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';

describe('SettingsPage', () => {
  const baseUser: User = {
    id: '1',
    email: 'anna@example.com',
    name: 'Anna',
    emailVerified: false,
    isLender: false,
    phoneNumber: '+420123456789',
    isOnboarded: true,
    authProvider: AuthProvider.Local,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  async function setup(
    currentUser: User | null = baseUser,
    connectStatus: ConnectStatus = { hasAccount: false, payoutsEnabled: false },
    connectStatusSource?: Subject<ConnectStatus>,
    refreshedUser: User | null | Subject<User | null> = currentUser,
  ) {
    await TestBed.configureTestingModule({
      imports: [SettingsPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(currentUser);
    const refreshCurrentUserSpy = vi
      .spyOn(auth, 'refreshCurrentUser')
      .mockReturnValue(
        refreshedUser instanceof Subject ? refreshedUser.asObservable() : of(refreshedUser),
      );
    const alert = TestBed.inject(Alert);
    const alertSpy = vi.spyOn(alert, 'show');
    const connect = TestBed.inject(Connect);
    const getStatusSpy = vi
      .spyOn(connect, 'getStatus')
      .mockReturnValue(
        connectStatusSource ? connectStatusSource.asObservable() : of(connectStatus),
      );

    const fixture = TestBed.createComponent(SettingsPage);
    fixture.detectChanges();

    return {
      fixture,
      component: fixture.componentInstance,
      auth,
      refreshCurrentUserSpy,
      alertSpy,
      connect,
      getStatusSpy,
    };
  }

  describe('Refresh on init', () => {
    it('calls refreshCurrentUser() on init', async () => {
      const { refreshCurrentUserSpy } = await setup();
      expect(refreshCurrentUserSpy).toHaveBeenCalledTimes(1);
    });

    it('shows the page as verified once the refreshed user comes back verified', async () => {
      // Real Auth (no currentUser spy) so the signal actually updates.
      await TestBed.configureTestingModule({
        imports: [SettingsPage],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();
      const auth = TestBed.inject(Auth);
      const http = TestBed.inject(HttpTestingController);
      auth.refreshCurrentUser().subscribe();
      http.expectOne((r) => r.url.endsWith('/auth/me')).flush(baseUser);

      const fixture = TestBed.createComponent(SettingsPage);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Not verified yet');

      http.expectOne((r) => r.url.endsWith('/auth/me')).flush({ ...baseUser, emailVerified: true });
      await fixture.whenStable();

      expect(fixture.nativeElement.textContent).not.toContain('Not verified yet');
      expect(fixture.nativeElement.textContent).toContain('Verified');
    });
  });

  describe('Profile section', () => {
    it('pre-fills name and phone from the current user', async () => {
      const { component } = await setup();
      expect(component.profileForm.controls.name.value).toBe('Anna');
      expect(component.profileForm.controls.phoneNumber.value).toBe('+420123456789');
    });

    it('patches name and phone with the refreshed user', async () => {
      const { component } = await setup(baseUser, undefined, undefined, {
        ...baseUser,
        name: 'Anna Nová',
        phoneNumber: '+420987654321',
      });
      expect(component.profileForm.controls.name.value).toBe('Anna Nová');
      expect(component.profileForm.controls.phoneNumber.value).toBe('+420987654321');
    });

    it('keeps a field the user already edited when the refreshed user arrives', async () => {
      const refreshed = new Subject<User | null>();
      const { component } = await setup(baseUser, undefined, undefined, refreshed);
      component.profileForm.controls.name.setValue('Typed name');
      component.profileForm.controls.name.markAsDirty();

      refreshed.next({ ...baseUser, name: 'Server name', phoneNumber: '+420987654321' });

      expect(component.profileForm.controls.name.value).toBe('Typed name');
      expect(component.profileForm.controls.phoneNumber.value).toBe('+420987654321');
    });

    it('focuses the first invalid profile field on an invalid submit', async () => {
      const { component, fixture } = await setup();
      component.profileForm.controls.name.setValue('   ');
      fixture.detectChanges();
      component.submitProfile();

      expect(document.activeElement).toBe(
        fixture.nativeElement.querySelector('[formControlName="name"]'),
      );
    });

    it('calls updateProfile() and shows a success alert', async () => {
      const { component, auth, alertSpy } = await setup();
      vi.spyOn(auth, 'updateProfile').mockReturnValue(
        of({ user: { ...baseUser, name: 'Anna Updated' } }),
      );

      component.profileForm.setValue({ name: 'Anna Updated', phoneNumber: '+420123456789' });
      component.submitProfile();

      expect(auth.updateProfile).toHaveBeenCalledWith('Anna Updated', '+420123456789');
      expect(alertSpy).toHaveBeenCalledWith('Details updated', AlertType.Success);
    });

    it('shows an error alert when updateProfile() fails', async () => {
      const { component, auth, alertSpy } = await setup();
      vi.spyOn(auth, 'updateProfile').mockReturnValue(throwError(() => new Error('bad request')));

      component.profileForm.setValue({ name: 'Anna Updated', phoneNumber: '+420123456789' });
      component.submitProfile();

      expect(alertSpy).toHaveBeenCalledWith(
        'Could not save your details. Please check them and try again.',
        AlertType.Error,
      );
    });
    it('does not call updateProfile() for a whitespace-only or over-100-character name', async () => {
      const { fixture, component, auth } = await setup();
      const spy = vi.spyOn(auth, 'updateProfile');

      component.profileForm.setValue({ name: '   ', phoneNumber: '+420123456789' });
      expect(component.profileForm.controls.name.hasError('blank')).toBe(true);
      component.submitProfile();

      component.profileForm.controls.name.setValue('a'.repeat(101));
      component.submitProfile();
      fixture.detectChanges();

      expect(spy).not.toHaveBeenCalled();
      expect(fixture.nativeElement.textContent).toContain(
        'Full name must be at most 100 characters.',
      );
    });
  });

  describe('Password section', () => {
    it('is shown for a local (email/password) account', async () => {
      const { fixture } = await setup({ ...baseUser, authProvider: AuthProvider.Local });
      const heading = Array.from<Element>(fixture.nativeElement.querySelectorAll('h2')).find(
        (el) => el.textContent === 'Password',
      );
      expect(heading).not.toBeUndefined();
    });

    it('is hidden for a Google account', async () => {
      const { fixture } = await setup({ ...baseUser, authProvider: AuthProvider.Google });
      const heading = Array.from<Element>(fixture.nativeElement.querySelectorAll('h2')).find(
        (el) => el.textContent === 'Password',
      );
      expect(heading).toBeUndefined();
    });

    it('does not call changePassword() when the new passwords do not match', async () => {
      const { component, auth, alertSpy } = await setup();
      const spy = vi.spyOn(auth, 'changePassword');

      component.passwordForm.setValue({
        currentPassword: 'oldPassword123',
        newPassword: 'newPassword456',
        confirmPassword: 'somethingElse789',
      });
      component.submitPassword();

      expect(spy).not.toHaveBeenCalled();
      expect(component.passwordErrorMessage()).toBe('Passwords do not match.');
    });

    it('calls changePassword() and shows a success alert, clearing the form', async () => {
      const { component, auth, alertSpy } = await setup();
      vi.spyOn(auth, 'changePassword').mockReturnValue(of({ message: 'Password changed.' }));

      component.passwordForm.setValue({
        currentPassword: 'oldPassword123',
        newPassword: 'newPassword456',
        confirmPassword: 'newPassword456',
      });
      component.submitPassword();

      expect(auth.changePassword).toHaveBeenCalledWith('oldPassword123', 'newPassword456');
      expect(alertSpy).toHaveBeenCalledWith('Password changed.', AlertType.Success);
      expect(component.passwordForm.controls.currentPassword.value).toBe('');
    });

    it('does not show the cleared password fields as invalid after a successful change', async () => {
      const { fixture, component, auth } = await setup();
      vi.spyOn(auth, 'changePassword').mockReturnValue(of({ message: 'Password changed.' }));
      component.passwordForm.setValue({
        currentPassword: 'oldPassword123',
        newPassword: 'newPassword456',
        confirmPassword: 'newPassword456',
      });
      const passwordForm = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('form'),
      ).find((f) => f.querySelector('input[formControlName="newPassword"]'));
      expect(passwordForm).toBeDefined();
      passwordForm!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(passwordForm!.querySelectorAll('.mat-form-field-invalid').length).toBe(0);
      expect(passwordForm!.querySelectorAll('mat-error').length).toBe(0);
    });

    it('shows the wrong-current-password error inline, not as a toast (400, current_password_incorrect)', async () => {
      const { component, auth, alertSpy } = await setup();
      vi.spyOn(auth, 'changePassword').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: {
                error: 'Current password is incorrect.',
                code: ApiErrorCode.CurrentPasswordIncorrect,
              },
            }),
        ),
      );

      component.passwordForm.setValue({
        currentPassword: 'wrongPassword',
        newPassword: 'newPassword456',
        confirmPassword: 'newPassword456',
      });
      component.submitPassword();

      expect(component.passwordErrorMessage()).toBe('Current password is incorrect.');
      expect(alertSpy).not.toHaveBeenCalled();
    });

    it.each([
      [
        'the Google-only-account error (400, no_password_set)',
        new HttpErrorResponse({
          status: 400,
          error: { error: 'x', code: ApiErrorCode.NoPasswordSet },
        }),
        "This account doesn't have a password set.",
      ],
      [
        'the generic error for any other 400',
        new HttpErrorResponse({ status: 400, error: { error: 'Invalid request body' } }),
        'Could not change your password. Please try again.',
      ],
      [
        'the rate-limit error (429)',
        new HttpErrorResponse({ status: 429, error: {} }),
        'Too many attempts. Please wait a few minutes and try again.',
      ],
    ])('shows %s inline', async (_label, error, expected) => {
      const { component, auth, alertSpy } = await setup();
      vi.spyOn(auth, 'changePassword').mockReturnValue(throwError(() => error));

      component.passwordForm.setValue({
        currentPassword: 'anything',
        newPassword: 'newPassword456',
        confirmPassword: 'newPassword456',
      });
      component.submitPassword();

      expect(component.passwordErrorMessage()).toBe(expected);
      expect(alertSpy).not.toHaveBeenCalled();
    });

    it('focuses the first invalid password field on an invalid submit', async () => {
      const { component, fixture } = await setup();
      component.passwordForm.setValue({
        currentPassword: 'old',
        newPassword: '',
        confirmPassword: '',
      });
      fixture.detectChanges();
      component.submitPassword();

      expect(document.activeElement).toBe(
        fixture.nativeElement.querySelector('[formControlName="newPassword"]'),
      );
    });
  });

  describe('Become a lender section', () => {
    it('is shown for a non-lender', async () => {
      const { fixture } = await setup({ ...baseUser, isLender: false });

      const heading = Array.from<Element>(fixture.nativeElement.querySelectorAll('h2')).find(
        (el) => el.textContent === 'Become a lender',
      );
      expect(heading).not.toBeUndefined();
    });

    it('is hidden for an existing lender', async () => {
      const { fixture } = await setup({ ...baseUser, isLender: true });

      const heading = Array.from<Element>(fixture.nativeElement.querySelectorAll('h2')).find(
        (el) => el.textContent === 'Become a lender',
      );
      expect(heading).toBeUndefined();
    });

    it('calls Auth.becomeLender() and shows a success alert', async () => {
      const { component, auth, alertSpy } = await setup({ ...baseUser, isLender: false });
      const lenderUser = { ...baseUser, isLender: true };
      vi.spyOn(auth, 'becomeLender').mockReturnValue(of({ user: lenderUser }));

      component.becomeLender();

      expect(auth.becomeLender).toHaveBeenCalled();
      expect(alertSpy).toHaveBeenCalledWith(
        'You are now a lender. Set up payouts next to start listing.',
        AlertType.Success,
      );
      expect(component.becomeLenderSubmitting()).toBe(false);
    });

    it('shows the backend error message when becomeLender() fails', async () => {
      const { component, auth, alertSpy } = await setup({ ...baseUser, isLender: false });
      vi.spyOn(auth, 'becomeLender').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({ status: 409, error: { error: 'Complete onboarding first' } }),
        ),
      );

      component.becomeLender();

      expect(alertSpy).toHaveBeenCalledWith('Complete onboarding first', AlertType.Error);
      expect(component.becomeLenderSubmitting()).toBe(false);
    });
  });

  describe('Payouts section', () => {
    it('is hidden for non-lenders, and getStatus() is not called', async () => {
      const { fixture, getStatusSpy } = await setup({ ...baseUser, isLender: false });

      const heading = Array.from<Element>(fixture.nativeElement.querySelectorAll('h2')).find(
        (el) => el.textContent === 'Payouts',
      );
      expect(heading).toBeUndefined();
      expect(getStatusSpy).not.toHaveBeenCalled();
    });

    it('shows the enabled message when payoutsEnabled is true', async () => {
      const { fixture, getStatusSpy } = await setup(
        { ...baseUser, isLender: true },
        {
          hasAccount: true,
          payoutsEnabled: true,
        },
      );

      expect(getStatusSpy).toHaveBeenCalled();
      expect(fixture.nativeElement.textContent).toContain('Payouts are set up.');
    });

    it('shows the "Set up payouts" button when payoutsEnabled is false, and clicking it starts onboarding', async () => {
      const { fixture, component, connect } = await setup(
        { ...baseUser, isLender: true, emailVerified: true },
        {
          hasAccount: false,
          payoutsEnabled: false,
        },
      );
      const startSpy = vi.spyOn(connect, 'startOnboarding').mockReturnValue(of(undefined));

      expect(fixture.nativeElement.textContent).toContain('Payouts are not set up yet.');

      component.startPayoutOnboarding();

      expect(startSpy).toHaveBeenCalled();
    });

    it('shows "Continue setup" when a Stripe account exists but payouts are not enabled', async () => {
      const { fixture } = await setup(
        { ...baseUser, isLender: true, emailVerified: true },
        { hasAccount: true, payoutsEnabled: false },
      );
      const labels = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('button')).map(
        (b) => b.textContent?.trim(),
      );
      expect(labels).toContain('Continue setup');
      expect(labels).not.toContain('Set up payouts');
    });

    it('clears submitting when startOnboarding() fails', async () => {
      const { component, connect } = await setup({
        ...baseUser,
        isLender: true,
        emailVerified: true,
      });
      vi.spyOn(connect, 'startOnboarding').mockReturnValue(
        throwError(() => new Error('network error')),
      );

      component.startPayoutOnboarding();

      expect(component.payoutSubmitting()).toBe(false);
    });

    it('shows verify-email messaging instead of the "Set up payouts" button for an unverified lender', async () => {
      const { fixture } = await setup(
        { ...baseUser, isLender: true, emailVerified: false },
        {
          hasAccount: false,
          payoutsEnabled: false,
        },
      );

      expect(fixture.nativeElement.textContent).toContain(
        'Verify your email before setting up payouts',
      );
      const buttons: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
      expect(buttons.some((b) => b.textContent?.includes('Set up payouts'))).toBe(false);
    });

    it('does not call Connect.startOnboarding() when startPayoutOnboarding() runs while unverified', async () => {
      const { component, connect } = await setup(
        { ...baseUser, isLender: true, emailVerified: false },
        {
          hasAccount: false,
          payoutsEnabled: false,
        },
      );
      const startSpy = vi.spyOn(connect, 'startOnboarding');

      component.startPayoutOnboarding();

      expect(startSpy).not.toHaveBeenCalled();
    });

    it('shows a loading indicator while getStatus() is pending, not the "not set up" fallback', async () => {
      const statusSource = new Subject<ConnectStatus>();
      const { fixture, component } = await setup(
        { ...baseUser, isLender: true, emailVerified: true },
        undefined,
        statusSource,
      );

      expect(component.payoutStatusLoading()).toBe(true);
      expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('Payouts are not set up yet.');

      statusSource.next({ hasAccount: false, payoutsEnabled: false });
      statusSource.complete();
      fixture.detectChanges();

      expect(component.payoutStatusLoading()).toBe(false);
      expect(fixture.nativeElement.textContent).toContain('Payouts are not set up yet.');
    });

    it('shows an error message and a Retry button when getStatus() fails, not the "not set up" fallback', async () => {
      const { fixture, component, getStatusSpy } = await setup({ ...baseUser, isLender: true });
      getStatusSpy.mockReturnValue(throwError(() => new Error('network error')));

      component.loadPayoutStatus();
      fixture.detectChanges();

      expect(component.payoutStatusError()).toBe(true);
      expect(fixture.nativeElement.textContent).toContain('Could not load your payout status.');
      expect(fixture.nativeElement.textContent).not.toContain('Payouts are not set up yet.');
      const retryButton: HTMLElement | null =
        Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Retry'),
        ) ?? null;
      expect(retryButton).not.toBeNull();
    });

    it('retrying after an error clears the error state and shows the fresh status', async () => {
      const { fixture, component, getStatusSpy } = await setup({ ...baseUser, isLender: true });
      getStatusSpy.mockReturnValue(throwError(() => new Error('network error')));
      component.loadPayoutStatus();
      expect(component.payoutStatusError()).toBe(true);

      getStatusSpy.mockReturnValue(of({ hasAccount: true, payoutsEnabled: true }));
      component.loadPayoutStatus();
      fixture.detectChanges();

      expect(component.payoutStatusError()).toBe(false);
      expect(fixture.nativeElement.textContent).toContain('Payouts are set up.');
    });
  });

  describe('Default pickup point section', () => {
    it('is hidden for non-lenders', async () => {
      const { fixture } = await setup({ ...baseUser, isLender: false });

      const heading = Array.from<Element>(fixture.nativeElement.querySelectorAll('h2')).find(
        (el) => el.textContent === 'Return Z-BOX',
      );
      expect(heading).toBeUndefined();
      expect(fixture.nativeElement.querySelector('app-packeta-picker')).toBeNull();
    });

    it('settings shows the return Z-BOX picker for a lender', async () => {
      const { fixture } = await setup({ ...baseUser, isLender: true });

      expect(fixture.nativeElement.querySelector('app-packeta-picker mat-select')).not.toBeNull();
    });

    it('is shown for lenders, with "No return Z-BOX set yet" when none is set', async () => {
      const { fixture } = await setup({
        ...baseUser,
        isLender: true,
        packetaDefaultPickupPointId: null,
      });

      const heading = Array.from<Element>(fixture.nativeElement.querySelectorAll('h2')).find(
        (el) => el.textContent === 'Return Z-BOX',
      );
      expect(heading).not.toBeUndefined();
      expect(fixture.nativeElement.textContent).toContain('No return Z-BOX set yet.');
      expect(fixture.nativeElement.querySelector('app-packeta-picker')).not.toBeNull();
    });

    it('falls back to showing the id when the user has one but no name (e.g. set before names were tracked)', async () => {
      const { fixture } = await setup({
        ...baseUser,
        isLender: true,
        packetaDefaultPickupPointId: '1001',
        packetaDefaultPickupPointName: null,
        isAdmin: false,
      });
      expect(fixture.nativeElement.textContent).toContain('Return Z-BOX: 1001');
    });

    it('shows the name instead of the id when both are set', async () => {
      const { fixture } = await setup({
        ...baseUser,
        isLender: true,
        packetaDefaultPickupPointId: '1001',
        packetaDefaultPickupPointName: 'Brno, Z-BOX Main Square',
        isAdmin: false,
      });
      expect(fixture.nativeElement.textContent).toContain('Return Z-BOX: Brno, Z-BOX Main Square');
      expect(fixture.nativeElement.textContent).not.toContain('Return Z-BOX: 1001');
    });

    it('saves the chosen Z-BOX through Auth.setDefaultPickupPoint()', async () => {
      const { component, auth } = await setup({ ...baseUser, isLender: true });
      const saveSpy = vi
        .spyOn(auth, 'setDefaultPickupPoint')
        .mockReturnValue(of({ user: baseUser }));

      component.setDefaultPickupPoint({ id: '9999', name: 'Brno, Z-BOX Main Square' });

      expect(saveSpy).toHaveBeenCalledWith('9999', 'Brno, Z-BOX Main Square');
    });

    it('shows an error alert when setDefaultPickupPoint() fails', async () => {
      const { component, auth, alertSpy } = await setup({ ...baseUser, isLender: true });
      vi.spyOn(auth, 'setDefaultPickupPoint').mockReturnValue(
        throwError(() => new Error('network error')),
      );

      component.setDefaultPickupPoint({ id: '9999', name: 'Brno, Z-BOX Main Square' });

      expect(alertSpy).toHaveBeenCalledWith(
        'Could not set your return Z-BOX. Please try again.',
        AlertType.Error,
      );
    });

    it('resets the picker to the saved Z-BOX when saving fails', async () => {
      const { fixture, component, auth } = await setup({
        ...baseUser,
        isLender: true,
        packetaDefaultPickupPointId: '1001',
      });
      vi.spyOn(auth, 'setDefaultPickupPoint').mockReturnValue(
        throwError(() => new Error('network error')),
      );
      const picker = fixture.debugElement.query(By.directive(PacketaPicker))
        .componentInstance as PacketaPicker;

      picker.selectedPointId.set('9999');
      fixture.detectChanges();
      component.setDefaultPickupPoint({ id: '9999', name: 'Brno, Z-BOX Main Square' });
      fixture.detectChanges();

      expect(picker.selectedPointId()).toBe('1001');
    });
  });

  describe('Account section', () => {
    it('shows the Resend button when the email is not verified', async () => {
      const { fixture } = await setup({ ...baseUser, emailVerified: false });
      const button: HTMLElement | null = fixture.nativeElement.querySelector('.resend-button');
      expect(button).not.toBeNull();
    });

    it('hides the Resend button when the email is already verified', async () => {
      const { fixture } = await setup({ ...baseUser, emailVerified: true });
      const button: HTMLElement | null = fixture.nativeElement.querySelector('.resend-button');
      expect(button).toBeNull();
    });

    it('calls resendVerificationEmail() and shows a success alert', async () => {
      const { component, auth, alertSpy } = await setup({ ...baseUser, emailVerified: false });
      vi.spyOn(auth, 'resendVerificationEmail').mockReturnValue(
        of({ message: 'Verification email sent.' }),
      );

      component.resendVerification();

      expect(auth.resendVerificationEmail).toHaveBeenCalled();
      expect(alertSpy).toHaveBeenCalledWith('Verification email sent.', AlertType.Success);
    });
  });
});
