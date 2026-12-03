import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { GoogleSignInButton } from './google-sign-in-button';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import type { User } from '../../../core/interfaces/user.interface';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';

describe('GoogleSignInButton', () => {
  const mockUser: User = {
    id: '1',
    email: 'g@b.com',
    name: 'G',
    emailVerified: true,
    isLender: false,
    phoneNumber: null,
    isOnboarded: true,
    authProvider: AuthProvider.Google,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [GoogleSignInButton],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(GoogleSignInButton);
    const component = fixture.componentInstance;
    const auth = TestBed.inject(Auth);
    const router = TestBed.inject(Router);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const navigateByUrlSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    return { component, auth, router, navigateSpy, navigateByUrlSpy, alertSpy };
  }

  describe('English button rendering (V4)', () => {
    afterEach(() => {
      delete (window as { google?: unknown }).google;
      document
        .querySelectorAll('script[src*="accounts.google.com/gsi/client"]')
        .forEach((el) => el.remove());
    });

    it('passes locale: "en" so the button renders in English regardless of browser locale', async () => {
      const renderButtonSpy = vi.fn();
      (window as { google?: unknown }).google = {
        accounts: { id: { initialize: vi.fn(), renderButton: renderButtonSpy } },
      };

      await TestBed.configureTestingModule({
        imports: [GoogleSignInButton],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();
      const fixture = TestBed.createComponent(GoogleSignInButton);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(renderButtonSpy).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ locale: 'en' }),
      );
    });

    it("loads the GSI script with hl=en — renderButton's own locale option does not control the widget language", async () => {
      // window.google deliberately left undefined so loadGoogleScript() appends the <script> tag.
      await TestBed.configureTestingModule({
        imports: [GoogleSignInButton],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();
      const fixture = TestBed.createComponent(GoogleSignInButton);
      fixture.detectChanges();
      await fixture.whenStable();

      const script: HTMLScriptElement | null = document.head.querySelector(
        'script[src*="accounts.google.com/gsi/client"]',
      );
      expect(script).not.toBeNull();
      expect(script!.src).toBe('https://accounts.google.com/gsi/client?hl=en');
    });
  });

  it('logs in via Auth and navigates to /home when a credential is received', async () => {
    const { component, auth, navigateByUrlSpy } = await setup();
    vi.spyOn(auth, 'loginWithGoogle').mockReturnValue(of({ user: mockUser }));

    component.handleCredentialResponse('fake-id-token');

    expect(auth.loginWithGoogle).toHaveBeenCalledWith('fake-id-token');
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/' + AppRoutes.Home);
  });

  it('shows an error alert when loginWithGoogle() fails', async () => {
    const { component, auth, alertSpy } = await setup();
    vi.spyOn(auth, 'loginWithGoogle').mockReturnValue(throwError(() => new Error('network')));

    component.handleCredentialResponse('fake-id-token');

    expect(alertSpy).toHaveBeenCalledWith(
      'Could not sign in with Google. Please try again.',
      AlertType.Error,
    );
  });

  it('shows the backend message for a 409 (unverified account exists with this email)', async () => {
    const { component, auth, alertSpy } = await setup();
    vi.spyOn(auth, 'loginWithGoogle').mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              error:
                'An account with this email already exists — verify it or reset your password.',
            },
          }),
      ),
    );

    component.handleCredentialResponse('fake-id-token');

    expect(alertSpy).toHaveBeenCalledWith(
      'An account with this email already exists — verify it or reset your password.',
      AlertType.Error,
    );
  });

  it('shows the blocked-account message for account_blocked', async () => {
    const { component, auth, alertSpy } = await setup();
    vi.spyOn(auth, 'loginWithGoogle').mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: {
              code: 'account_blocked',
              error: 'This account is blocked. Contact Lendly support.',
            },
          }),
      ),
    );

    component.handleCredentialResponse('fake-id-token');

    expect(alertSpy).toHaveBeenCalledWith(
      'This account is blocked. Contact Lendly support.',
      AlertType.Error,
    );
  });

  it('shows an error alert instead of calling the service when the credential is missing', async () => {
    const { component, auth, alertSpy } = await setup();
    const spy = vi.spyOn(auth, 'loginWithGoogle');

    component.handleCredentialResponse('');

    expect(spy).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith(
      'Could not sign in with Google. Please try again.',
      AlertType.Error,
    );
  });
});
