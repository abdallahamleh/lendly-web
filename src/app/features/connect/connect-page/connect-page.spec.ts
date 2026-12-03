import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ConnectPage } from './connect-page';
import { Connect } from '../../../core/services/connect';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import type { ConnectStatus } from '../../../core/interfaces/connect.interface';
import type { User } from '../../../core/interfaces/user.interface';

describe('ConnectPage', () => {
  const baseUser: User = {
    id: 'u1',
    email: 'lender@example.com',
    name: 'Lender',
    emailVerified: true,
    isLender: true,
    phoneNumber: null,
    isOnboarded: true,
    authProvider: AuthProvider.Local,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  async function setup(
    status: ConnectStatus | 'error',
    { emailVerified = true }: { emailVerified?: boolean } = {},
  ) {
    await TestBed.configureTestingModule({
      imports: [ConnectPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const connect = TestBed.inject(Connect);
    if (status === 'error') {
      vi.spyOn(connect, 'getStatus').mockReturnValue(throwError(() => new Error('network error')));
    } else {
      vi.spyOn(connect, 'getStatus').mockReturnValue(of(status));
    }
    const router = TestBed.inject(Router);
    // Mock navigate before creating the component/detectChanges so ngOnInit's
    // navigation call (if any) is captured by the spy, not the real router.
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');

    // Auth mocked before createComponent, same timing rule as elsewhere in this codebase:
    // a computed() field can read it at construction time.
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, emailVerified });
    const refreshCurrentUserSpy = vi
      .spyOn(auth, 'refreshCurrentUser')
      .mockReturnValue(of({ ...baseUser, emailVerified }));

    const fixture = TestBed.createComponent(ConnectPage);
    const component = fixture.componentInstance;

    return { fixture, component, connect, router, refreshCurrentUserSpy, navigateSpy, alertSpy };
  }

  it('refreshes the current user on init', async () => {
    const { fixture, refreshCurrentUserSpy } = await setup({
      hasAccount: false,
      payoutsEnabled: false,
    });
    fixture.detectChanges();
    expect(refreshCurrentUserSpy).toHaveBeenCalledTimes(1);
  });

  it('unblocks payout setup once the refreshed user comes back verified', async () => {
    // Real Auth (no spies on it) so the signal actually updates.
    await TestBed.configureTestingModule({
      imports: [ConnectPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    vi.spyOn(TestBed.inject(Connect), 'getStatus').mockReturnValue(
      of({ hasAccount: false, payoutsEnabled: false }),
    );
    const auth = TestBed.inject(Auth);
    const http = TestBed.inject(HttpTestingController);
    auth.refreshCurrentUser().subscribe();
    http.expectOne((r) => r.url.endsWith('/auth/me')).flush({ ...baseUser, emailVerified: false });

    const fixture = TestBed.createComponent(ConnectPage);
    fixture.detectChanges();
    expect(fixture.componentInstance['emailUnverified']()).toBe(true);

    http.expectOne((r) => r.url.endsWith('/auth/me')).flush({ ...baseUser, emailVerified: true });
    await fixture.whenStable();

    expect(fixture.componentInstance['emailUnverified']()).toBe(false);
  });

  it('calls getStatus() on init and navigates to /items/new when payoutsEnabled is already true', async () => {
    const { fixture, component, connect, navigateSpy } = await setup({
      hasAccount: true,
      payoutsEnabled: true,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(connect.getStatus).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Items, 'new']);
  });

  it('shows the explainer (stops checking) when payoutsEnabled is false', async () => {
    const { fixture, component, navigateSpy } = await setup({
      hasAccount: false,
      payoutsEnabled: false,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.checking()).toBe(false);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('labels the button "Set up payouts" when there is no Stripe account yet', async () => {
    const { fixture } = await setup({ hasAccount: false, payoutsEnabled: false });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button').textContent).toContain('Set up payouts');
  });

  it('labels the button "Continue setup" when a Stripe account exists but payouts are not enabled', async () => {
    const { fixture } = await setup({ hasAccount: true, payoutsEnabled: false });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button').textContent).toContain('Continue setup');
  });

  it('stops checking (without navigating) when getStatus() errors', async () => {
    const { fixture, component, navigateSpy } = await setup('error');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.checking()).toBe(false);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('startOnboarding() hands off to Connect.startOnboarding()', async () => {
    const { fixture, component, connect } = await setup({
      hasAccount: false,
      payoutsEnabled: false,
    });
    fixture.detectChanges();
    await fixture.whenStable();
    vi.spyOn(connect, 'startOnboarding').mockReturnValue(of(undefined));

    component.startOnboarding();

    expect(connect.startOnboarding).toHaveBeenCalled();
    expect(component.submitting()).toBe(true);
  });

  it('startOnboarding() clears submitting on failure', async () => {
    const { fixture, component, connect } = await setup({
      hasAccount: false,
      payoutsEnabled: false,
    });
    fixture.detectChanges();
    await fixture.whenStable();
    vi.spyOn(connect, 'startOnboarding').mockReturnValue(
      throwError(() => new Error('network error')),
    );

    component.startOnboarding();

    expect(component.submitting()).toBe(false);
  });

  describe('unverified email', () => {
    it('shows the verify-email message instead of the "Set up payouts" button', async () => {
      const { fixture } = await setup(
        { hasAccount: false, payoutsEnabled: false },
        { emailVerified: false },
      );
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.nativeElement.textContent).toContain(
        'Verify your email before setting up payouts.',
      );
      const button: HTMLElement | null = fixture.nativeElement.querySelector('button');
      expect(button).toBeNull();
    });

    it('does not call Connect.startOnboarding() when startOnboarding() runs while unverified', async () => {
      const { fixture, component, connect } = await setup(
        { hasAccount: false, payoutsEnabled: false },
        { emailVerified: false },
      );
      fixture.detectChanges();
      await fixture.whenStable();
      const startSpy = vi.spyOn(connect, 'startOnboarding');

      component.startOnboarding();

      expect(startSpy).not.toHaveBeenCalled();
    });

    it('still shows the "Set up payouts" button for a verified lender', async () => {
      const { fixture } = await setup(
        { hasAccount: false, payoutsEnabled: false },
        { emailVerified: true },
      );
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.nativeElement.textContent).toContain('Set up payouts');
      expect(fixture.nativeElement.textContent).not.toContain('Verify your email');
    });
  });
});
