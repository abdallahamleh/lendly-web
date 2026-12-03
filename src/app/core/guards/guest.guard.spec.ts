import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  convertToParamMap,
  provideRouter,
  Router,
  UrlTree,
} from '@angular/router';
import { guestGuard } from './guest.guard';
import { Auth } from '../services/auth';
import { AppRoutes } from '../enums/routes.enum';

const routeWith = (query: Record<string, string> = {}) =>
  ({ queryParamMap: convertToParamMap(query) }) as ActivatedRouteSnapshot;

describe('guestGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('allows access when there is no authenticated user', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(false);

    const result = TestBed.runInInjectionContext(() => guestGuard(routeWith(), {} as never));

    expect(result).toBe(true);
  });

  it('redirects to /home when already authenticated', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() => guestGuard(routeWith(), {} as never));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe(`/${AppRoutes.Home}`);
  });

  it('redirects to a safe returnUrl when already authenticated', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() =>
      guestGuard(routeWith({ returnUrl: '/admin' }), {} as never),
    );

    expect(router.serializeUrl(result as UrlTree)).toBe('/admin');
  });

  it('ignores an external returnUrl and goes home', () => {
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() =>
      guestGuard(routeWith({ returnUrl: '//evil.example' }), {} as never),
    );

    expect(router.serializeUrl(result as UrlTree)).toBe(`/${AppRoutes.Home}`);
  });
});
