import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { RegisterPage } from './register-page';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import type { User } from '../../../core/interfaces/user.interface';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';

describe('RegisterPage', () => {
  const mockUser: User = {
    id: '1',
    email: 'a@b.com',
    name: null,
    emailVerified: false,
    isLender: false,
    phoneNumber: null,
    isOnboarded: false,
    authProvider: AuthProvider.Local,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(RegisterPage);
    const component = fixture.componentInstance;
    const auth = TestBed.inject(Auth);
    const router = TestBed.inject(Router);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    await fixture.whenStable();
    return { fixture, component, auth, router, alertSpy };
  }

  it('does not call register() when the form is invalid (short password)', async () => {
    const { component, auth } = await setup();
    const registerSpy = vi.spyOn(auth, 'register');

    component.form.setValue({ email: 'a@b.com', password: 'short' });
    component.submit();

    expect(registerSpy).not.toHaveBeenCalled();
  });

  it('calls Auth.register() and navigates to /home on success', async () => {
    const { component, auth, router } = await setup();
    const navigateByUrlSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(auth, 'register').mockReturnValue(of({ user: mockUser }));

    component.form.setValue({ email: 'a@b.com', password: 'password123' });
    component.submit();

    expect(auth.register).toHaveBeenCalledWith('a@b.com', 'password123');
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/' + AppRoutes.Home);
  });

  async function registerWithReturnUrl(returnUrl: string) {
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ returnUrl }) } },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(RegisterPage);
    const navigateByUrlSpy = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockResolvedValue(true);
    vi.spyOn(TestBed.inject(Auth), 'register').mockReturnValue(of({ user: mockUser }));
    fixture.componentInstance.form.setValue({ email: 'a@b.com', password: 'password123' });
    fixture.componentInstance.submit();
    return navigateByUrlSpy;
  }

  it('navigates to returnUrl after registering', async () => {
    expect(await registerWithReturnUrl('/items/42')).toHaveBeenCalledWith('/items/42');
  });

  it('ignores an external returnUrl after registering', async () => {
    expect(await registerWithReturnUrl('//evil.com')).toHaveBeenCalledWith('/' + AppRoutes.Home);
  });

  it('shows a "verification email sent" notice on successful registration', async () => {
    const { component, auth, router, alertSpy } = await setup();
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(auth, 'register').mockReturnValue(of({ user: mockUser }));

    component.form.setValue({ email: 'a@b.com', password: 'password123' });
    component.submit();

    expect(alertSpy).toHaveBeenCalledWith(
      "We've sent a verification email — check your inbox.",
      AlertType.Info,
    );
  });

  it('shows a "may already be in use" error message on a 409', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'register').mockReturnValue(throwError(() => ({ status: 409 })));

    component.form.setValue({ email: 'a@b.com', password: 'password123' });
    component.submit();

    expect(component.errorMessage()).toBe(
      'Could not create your account. That email may already be in use.',
    );
  });

  it('shows a rate-limit error message on a 429', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'register').mockReturnValue(throwError(() => ({ status: 429 })));

    component.form.setValue({ email: 'a@b.com', password: 'password123' });
    component.submit();

    expect(component.errorMessage()).toBe(
      'Too many attempts. Please wait a few minutes and try again.',
    );
  });

  it('shows a generic error message for any other failure', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'register').mockReturnValue(throwError(() => ({ status: 500 })));

    component.form.setValue({ email: 'a@b.com', password: 'password123' });
    component.submit();

    expect(component.errorMessage()).toBe('Could not create your account. Please try again.');
  });
});
