import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { VerifyEmailPage } from './verify-email-page';
import { Auth } from '../../../core/services/auth';
import { VerificationStatus } from '../../../core/enums/verification-status.enum';

describe('VerifyEmailPage', () => {
  async function setup(mockResult: 'success' | 'failure') {
    await TestBed.configureTestingModule({
      imports: [VerifyEmailPage],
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

    const fixture = TestBed.createComponent(VerifyEmailPage);
    const auth = TestBed.inject(Auth);
    if (mockResult === 'success') {
      vi.spyOn(auth, 'verifyEmail').mockReturnValue(of({ message: 'verified' }));
    } else {
      vi.spyOn(auth, 'verifyEmail').mockReturnValue(throwError(() => new Error('bad token')));
    }
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    return { component, auth, fixture };
  }

  it('calls Auth.verifyEmail() with the token from the URL on init and shows success', async () => {
    const { component, auth } = await setup('success');
    expect(auth.verifyEmail).toHaveBeenCalledWith('tok123');
    expect(component.status()).toBe(VerificationStatus.Success);
  });

  it('shows an error state when verification fails', async () => {
    const { component } = await setup('failure');
    expect(component.status()).toBe(VerificationStatus.Error);
  });

  it('shows a link back to login on the error state', async () => {
    const { fixture } = await setup('failure');
    const loginLink: HTMLAnchorElement | null =
      fixture.nativeElement.querySelector('a[href="/login"]');
    expect(loginLink).not.toBeNull();
  });

  it('shows a distinct message for a network failure vs. an invalid token', async () => {
    await TestBed.configureTestingModule({
      imports: [VerifyEmailPage],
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

    const fixture = TestBed.createComponent(VerifyEmailPage);
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'verifyEmail').mockReturnValue(throwError(() => ({ status: 0 })));
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.errorMessage()).toBe(
      'Could not reach the server. Please check your connection and try again.',
    );
  });

  it('shows a "Log in" link (not "Continue") when there is no active session', async () => {
    const { fixture } = await setup('success');
    const loginLink: HTMLAnchorElement | null =
      fixture.nativeElement.querySelector('a[href="/login"]');
    const continueLink: HTMLAnchorElement | null =
      fixture.nativeElement.querySelector('a[href="/home"]');
    expect(loginLink).not.toBeNull();
    expect(continueLink).toBeNull();
  });

  it('offers to continue (not log in again) and refreshes currentUser when already logged in', async () => {
    await TestBed.configureTestingModule({
      imports: [VerifyEmailPage],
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

    const fixture = TestBed.createComponent(VerifyEmailPage);
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'verifyEmail').mockReturnValue(of({ message: 'verified' }));
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);
    const fetchSpy = vi.spyOn(auth, 'refreshCurrentUser').mockReturnValue(of(null));

    fixture.detectChanges();
    await fixture.whenStable();

    expect(fetchSpy).toHaveBeenCalled();
    const continueLink: HTMLAnchorElement | null =
      fixture.nativeElement.querySelector('a[href="/home"]');
    const loginLink: HTMLAnchorElement | null =
      fixture.nativeElement.querySelector('a[href="/login"]');
    expect(continueLink).not.toBeNull();
    expect(loginLink).toBeNull();
  });

  describe('reused link for an already-verified, logged-in user', () => {
    async function setupAlreadyVerified() {
      await TestBed.configureTestingModule({
        imports: [VerifyEmailPage],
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

      const fixture = TestBed.createComponent(VerifyEmailPage);
      const auth = TestBed.inject(Auth);
      vi.spyOn(auth, 'verifyEmail').mockReturnValue(
        throwError(() => ({ status: 400, error: { error: 'Invalid or expired token' } })),
      );
      vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);
      vi.spyOn(auth, 'currentUser').mockReturnValue({ emailVerified: true } as never);
      const component = fixture.componentInstance;
      fixture.detectChanges();
      await fixture.whenStable();
      return { component, auth, fixture };
    }

    it('shows "already verified" instead of "invalid or expired"', async () => {
      const { component } = await setupAlreadyVerified();
      expect(component.status()).toBe(VerificationStatus.AlreadyVerified);
    });

    it('shows the "already verified" message and a continue link', async () => {
      const { fixture } = await setupAlreadyVerified();
      expect(fixture.nativeElement.textContent).toContain('Your email is already verified');
      const continueLink: HTMLAnchorElement | null =
        fixture.nativeElement.querySelector('a[href="/home"]');
      expect(continueLink).not.toBeNull();
    });

    it('still shows the plain error state for a logged-in but unverified user', async () => {
      await TestBed.configureTestingModule({
        imports: [VerifyEmailPage],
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

      const fixture = TestBed.createComponent(VerifyEmailPage);
      const auth = TestBed.inject(Auth);
      vi.spyOn(auth, 'verifyEmail').mockReturnValue(throwError(() => ({ status: 400 })));
      vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);
      vi.spyOn(auth, 'currentUser').mockReturnValue({ emailVerified: false } as never);
      const component = fixture.componentInstance;
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.status()).toBe(VerificationStatus.Error);
    });
  });
});
