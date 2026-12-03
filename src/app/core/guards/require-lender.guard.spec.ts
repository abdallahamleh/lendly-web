import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { requireLenderGuard } from './require-lender.guard';
import { Auth } from '../services/auth';
import { Alert } from '../services/alert';
import { AlertType } from '../enums/alert-type.enum';
import type { User } from '../interfaces/user.interface';
import { AuthProvider } from '../enums/auth-provider.enum';

const baseUser: User = {
  id: '1',
  email: 'a@b.com',
  name: 'Anna',
  emailVerified: true,
  isLender: false,
  phoneNumber: '+420123456789',
  isOnboarded: true,
  authProvider: AuthProvider.Local,
  packetaDefaultPickupPointId: null,
  packetaDefaultPickupPointName: null,
  isAdmin: false,
};

describe('requireLenderGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('allows access when the current user isLender', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isLender: true });

    const result = TestBed.runInInjectionContext(() =>
      requireLenderGuard({} as never, {} as never),
    );

    expect(result).toBe(true);
  });

  it('redirects a logged-in customer-only user to /settings and shows an info snackbar', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(baseUser);
    const router = TestBed.inject(Router);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');

    const result = TestBed.runInInjectionContext(() =>
      requireLenderGuard({} as never, {} as never),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/settings');
    expect(alertSpy).toHaveBeenCalledWith(
      'Become a lender in Settings to list tools.',
      AlertType.Info,
    );
  });

  it('redirects a non-onboarded user to /settings without the become-a-lender alert', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isOnboarded: false });
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');

    const result = TestBed.runInInjectionContext(() =>
      requireLenderGuard({} as never, {} as never),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('redirects without an alert when there is no current user (authGuard wins)', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(null);

    const result = TestBed.runInInjectionContext(() =>
      requireLenderGuard({} as never, {} as never),
    );

    expect(result).toBeInstanceOf(UrlTree);
  });
});
