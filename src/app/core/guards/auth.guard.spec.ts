import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { RouterStateSnapshot } from '@angular/router';
import { authGuard } from './auth.guard';
import { Auth } from '../services/auth';
import { AppRoutes } from '../enums/routes.enum';

describe('authGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('allows access when authenticated', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: `/${AppRoutes.Home}` } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });

  it('redirects to /login with a returnUrl when not authenticated', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(false);
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: `/${AppRoutes.Home}` } as RouterStateSnapshot),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fhome');
  });
});
