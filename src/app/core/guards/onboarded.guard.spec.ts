import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { RouterStateSnapshot } from '@angular/router';
import { onboardedGuard } from './onboarded.guard';
import { Auth } from '../services/auth';
import { AppRoutes } from '../enums/routes.enum';
import type { User } from '../interfaces/user.interface';
import { AuthProvider } from '../enums/auth-provider.enum';

const baseUser: User = {
  id: '1',
  email: 'a@b.com',
  name: 'Anna',
  emailVerified: true,
  isLender: false,
  phoneNumber: null,
  isOnboarded: false,
  authProvider: AuthProvider.Local,
  packetaDefaultPickupPointId: null,
  packetaDefaultPickupPointName: null,
  isAdmin: false,
};

describe('onboardedGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it("allows access when there is no current user (not this guard's job)", () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(null);

    const result = TestBed.runInInjectionContext(() =>
      onboardedGuard({} as never, { url: `/${AppRoutes.Home}` } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });

  it('redirects to /onboarding when logged in but not onboarded', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isOnboarded: false });
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() =>
      onboardedGuard({} as never, { url: `/${AppRoutes.Home}` } as RouterStateSnapshot),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/onboarding?returnUrl=%2Fhome');
  });

  it('passes the requested url along as returnUrl', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isOnboarded: false });
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() =>
      onboardedGuard({} as never, { url: '/items/42' } as RouterStateSnapshot),
    );

    expect(router.serializeUrl(result as UrlTree)).toBe('/onboarding?returnUrl=%2Fitems%2F42');
  });

  it('allows access to /onboarding itself when not yet onboarded', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isOnboarded: false });

    const result = TestBed.runInInjectionContext(() =>
      onboardedGuard({} as never, { url: `/${AppRoutes.Onboarding}` } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });

  it('allows access to other routes once onboarded', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({
      ...baseUser,
      isOnboarded: true,
      isLender: true,
      phoneNumber: '+420123456789',
    });

    const result = TestBed.runInInjectionContext(() =>
      onboardedGuard({} as never, { url: `/${AppRoutes.Home}` } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });

  it('redirects away from /onboarding back to /home once already onboarded', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({
      ...baseUser,
      isOnboarded: true,
      isLender: false,
      phoneNumber: '+420123456789',
    });
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() =>
      onboardedGuard({} as never, { url: `/${AppRoutes.Onboarding}` } as RouterStateSnapshot),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/home');
  });
});
