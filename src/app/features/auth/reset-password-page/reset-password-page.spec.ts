import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ResetPasswordPage } from './reset-password-page';
import { Auth } from '../../../core/services/auth';

describe('ResetPasswordPage', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [ResetPasswordPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ token: 'tok123' }) } },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ResetPasswordPage);
    const component = fixture.componentInstance;
    const auth = TestBed.inject(Auth);
    await fixture.whenStable();
    return { component, auth };
  }

  it('reads the token from the query params on init', async () => {
    const { component } = await setup();
    expect(component.token).toBe('tok123');
  });

  it('does not submit when passwords do not match', async () => {
    const { component, auth } = await setup();
    const resetSpy = vi.spyOn(auth, 'resetPassword');

    component.form.setValue({ newPassword: 'password123', confirmPassword: 'different123' });
    component.submit();

    expect(resetSpy).not.toHaveBeenCalled();
    expect(component.errorMessage()).toBe('Passwords do not match.');
  });

  it('calls Auth.resetPassword() with the token and shows success', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'resetPassword').mockReturnValue(of({ message: 'ok' }));

    component.form.setValue({ newPassword: 'password123', confirmPassword: 'password123' });
    component.submit();

    expect(auth.resetPassword).toHaveBeenCalledWith('tok123', 'password123');
    expect(component.submitted()).toBe(true);
  });

  it('shows an error when the token is invalid/expired', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'resetPassword').mockReturnValue(throwError(() => ({ status: 400 })));

    component.form.setValue({ newPassword: 'password123', confirmPassword: 'password123' });
    component.submit();

    expect(component.errorMessage()).toBe('This reset link is invalid or has expired.');
  });

  it('shows a rate-limit message (not "invalid or expired") on a 429', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'resetPassword').mockReturnValue(throwError(() => ({ status: 429 })));

    component.form.setValue({ newPassword: 'password123', confirmPassword: 'password123' });
    component.submit();

    expect(component.errorMessage()).toBe(
      'Too many attempts. Please wait a few minutes and try again.',
    );
  });

  it('shows a network-specific error message when the request cannot reach the server', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'resetPassword').mockReturnValue(throwError(() => ({ status: 0 })));

    component.form.setValue({ newPassword: 'password123', confirmPassword: 'password123' });
    component.submit();

    expect(component.errorMessage()).toBe(
      'Could not reach the server. Please check your connection and try again.',
    );
  });
});
