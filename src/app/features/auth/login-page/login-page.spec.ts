import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LoginPage } from './login-page';
import { Auth } from '../../../core/services/auth';
import type { User } from '../../../core/interfaces/user.interface';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';

describe('LoginPage', () => {
  const mockUser: User = {
    id: '1',
    email: 'a@b.com',
    name: null,
    emailVerified: true,
    isLender: false,
    phoneNumber: null,
    isOnboarded: true,
    authProvider: AuthProvider.Local,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance;
    const auth = TestBed.inject(Auth);
    const router = TestBed.inject(Router);
    await fixture.whenStable();
    return { fixture, component, auth, router };
  }

  it('does not call login() when the form is invalid', () => {
    return setup().then(({ component, auth }) => {
      const loginSpy = vi.spyOn(auth, 'login');
      component.submit();
      expect(loginSpy).not.toHaveBeenCalled();
    });
  });

  it('calls Auth.login() and navigates to /home on success', async () => {
    const { component, auth, router } = await setup();
    const navigateByUrlSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(auth, 'login').mockReturnValue(of({ user: mockUser }));

    component.form.setValue({ email: 'a@b.com', password: 'password123' });
    component.submit();

    expect(auth.login).toHaveBeenCalledWith('a@b.com', 'password123');
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/' + AppRoutes.Home);
  });

  it('navigates to returnUrl when present in the query params', async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ returnUrl: '/items/42' }) } },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(LoginPage);
    const component = fixture.componentInstance;
    const auth = TestBed.inject(Auth);
    const router = TestBed.inject(Router);
    const navigateByUrlSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(auth, 'login').mockReturnValue(of({ user: mockUser }));

    component.form.setValue({ email: 'a@b.com', password: 'password123' });
    component.submit();

    expect(navigateByUrlSpy).toHaveBeenCalledWith('/items/42');
  });

  it('shows an error message when login() fails with a 401/400', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'login').mockReturnValue(throwError(() => ({ status: 401 })));

    component.form.setValue({ email: 'a@b.com', password: 'wrongpassword' });
    component.submit();

    expect(component.errorMessage()).toBe('Incorrect email or password.');
  });

  it('shows a network-specific error message when the request cannot reach the server', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'login').mockReturnValue(throwError(() => ({ status: 0 })));

    component.form.setValue({ email: 'a@b.com', password: 'wrongpassword' });
    component.submit();

    expect(component.errorMessage()).toBe(
      'Could not reach the server. Please check your connection and try again.',
    );
  });

  it('shows a rate-limit error message for a 429', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'login').mockReturnValue(throwError(() => ({ status: 429 })));

    component.form.setValue({ email: 'a@b.com', password: 'wrongpassword' });
    component.submit();

    expect(component.errorMessage()).toBe(
      'Too many attempts. Please wait a few minutes and try again.',
    );
  });

  it('shows a generic error message on a server error', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'login').mockReturnValue(throwError(() => ({ status: 500 })));

    component.form.setValue({ email: 'a@b.com', password: 'wrongpassword' });
    component.submit();

    expect(component.errorMessage()).toBe('Something went wrong. Please try again.');
  });

  it('shows the blocked-account message for account_blocked', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'login').mockReturnValue(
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

    component.form.setValue({ email: 'a@b.com', password: 'rightpassword' });
    component.submit();

    expect(component.errorMessage()).toBe('This account is blocked. Contact Lendly support.');
  });
});
