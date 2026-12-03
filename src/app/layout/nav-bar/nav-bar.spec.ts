import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NavBar } from './nav-bar';
import { Auth } from '../../core/services/auth';
import type { User } from '../../core/interfaces/user.interface';
import { AuthProvider } from '../../core/enums/auth-provider.enum';
import { AppRoutes } from '../../core/enums/routes.enum';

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

describe('NavBar', () => {
  // No Auth mocks: use only for fields read on render. Fields read at construction need
  // the mock before createComponent (see "shows the Settings link when authenticated").
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);
    const fixture = TestBed.createComponent(NavBar);
    return { fixture, auth };
  }

  it('logged out: shows exactly one "Log in" button and nothing else', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(null);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(false);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    const controls = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('nav a:not(.wordmark), nav button'),
    );
    expect(controls.map((c) => c.textContent?.trim())).toEqual(['Log in']);
    expect(controls[0].getAttribute('href')).toBe('/login');
  });

  it('logged in: no "Log in" button', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(baseUser);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a.login-button')).toBeNull();
  });

  it('shows the Home link when logged in', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(baseUser);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    const homeLinks = fixture.nativeElement.querySelectorAll('a[href="/home"]');
    expect(homeLinks.length).toBeGreaterThanOrEqual(1);
  });

  it('hides the Home link when logged out (V5)', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(null);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(false);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    // The wordmark ("Lendly") also links to /home and stays visible when
    // logged out — only the nav-links Home button (and its mobile-menu
    // equivalent) should be hidden.
    expect(fixture.nativeElement.querySelector('.nav-links a[href="/home"]')).toBeNull();
  });

  it('shows the My Listings link when the current user isLender', async () => {
    const { fixture, auth } = await setup();
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isLender: true });
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a[href="/my-listings"]');
    expect(link).not.toBeNull();
  });

  it('hides the My Listings link when the current user is not a lender', async () => {
    const { fixture, auth } = await setup();
    vi.spyOn(auth, 'currentUser').mockReturnValue(baseUser);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a[href="/my-listings"]');
    expect(link).toBeNull();
  });

  it('hides the My Listings link when there is no current user', async () => {
    const { fixture, auth } = await setup();
    vi.spyOn(auth, 'currentUser').mockReturnValue(null);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a[href="/my-listings"]');
    expect(link).toBeNull();
  });

  it('shows the Settings link when authenticated', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(baseUser);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a[href="/settings"]');
    expect(link).not.toBeNull();
  });

  it.each([
    { isAdmin: true, shown: true },
    { isAdmin: false, shown: false },
  ])('Admin link visible=$shown when isAdmin=$isAdmin', async ({ isAdmin, shown }) => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isAdmin });
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a[href="/admin"]');
    expect(link !== null).toBe(shown);
  });

  it('hides the Settings link when there is no current user', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(null);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(false);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a[href="/settings"]');
    expect(link).toBeNull();
  });

  it('shows Settings but not My Listings for an authenticated non-lender', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(baseUser);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a[href="/settings"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/my-listings"]')).toBeNull();
  });

  it('shows both Settings and My Listings for an authenticated lender', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isLender: true });
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a[href="/settings"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/my-listings"]')).not.toBeNull();
  });

  it('has no separate Orders link for a lender (lending lives on My bookings)', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isLender: true });
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a[href="/orders"]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('a[href="/my-bookings"]').length).toBe(1);
  });

  it('shows My Bookings for any authenticated user', async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(baseUser);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

    const fixture = TestBed.createComponent(NavBar);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a[href="/my-bookings"]')).not.toBeNull();
  });

  describe('mobile menu', () => {
    it('renders the same links as the desktop nav when opened', async () => {
      await TestBed.configureTestingModule({
        imports: [NavBar],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();

      const auth = TestBed.inject(Auth);
      vi.spyOn(auth, 'currentUser').mockReturnValue({ ...baseUser, isLender: true });
      vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);

      const fixture = TestBed.createComponent(NavBar);
      fixture.detectChanges();

      const trigger: HTMLButtonElement =
        fixture.nativeElement.querySelector('.mobile-menu-trigger');
      expect(trigger).not.toBeNull();
      trigger.click();
      fixture.detectChanges();
      await fixture.whenStable();

      const menuPanel = document.querySelector('.mat-mdc-menu-panel');
      expect(menuPanel).not.toBeNull();
      expect(menuPanel!.querySelector('a[href="/home"]')).not.toBeNull();
      expect(menuPanel!.querySelector('a[href="/my-listings"]')).not.toBeNull();
      expect(menuPanel!.querySelector('a[href="/orders"]')).toBeNull();
      expect(menuPanel!.querySelector('a[href="/my-bookings"]')).not.toBeNull();
      expect(menuPanel!.querySelector('a[href="/settings"]')).not.toBeNull();
    });

    it('hides the menu trigger entirely when logged out (V5 regression)', async () => {
      await TestBed.configureTestingModule({
        imports: [NavBar],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();

      const auth = TestBed.inject(Auth);
      vi.spyOn(auth, 'currentUser').mockReturnValue(null);
      vi.spyOn(auth, 'isAuthenticated').mockReturnValue(false);

      const fixture = TestBed.createComponent(NavBar);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.mobile-menu-trigger')).toBeNull();
    });
  });

  describe('welcome name', () => {
    async function render(user: User | null, authed = true) {
      await TestBed.configureTestingModule({
        imports: [NavBar],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();
      const auth = TestBed.inject(Auth);
      vi.spyOn(auth, 'currentUser').mockReturnValue(user);
      vi.spyOn(auth, 'isAuthenticated').mockReturnValue(authed);
      const fixture = TestBed.createComponent(NavBar);
      fixture.detectChanges();
      return fixture;
    }

    it('shows the first name when onboarded', async () => {
      const fixture = await render({ ...baseUser, name: '  Jane  Doe ' });
      const welcome = fixture.nativeElement.querySelector('.brand .welcome');
      expect(welcome.textContent.trim()).toBe('Welcome, Jane');
      expect(welcome.previousElementSibling.classList).toContain('wordmark');
      expect(fixture.nativeElement.querySelector('.nav-links .welcome')).toBeNull();
    });

    it.each([
      { label: 'logged out', user: null, authed: false },
      { label: 'not onboarded', user: { ...baseUser, isOnboarded: false }, authed: true },
      { label: 'empty name', user: { ...baseUser, name: '   ' }, authed: true },
    ])('is hidden when $label', async ({ user, authed }) => {
      const fixture = await render(user, authed);
      expect(fixture.nativeElement.querySelector('.welcome')).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('Welcome');
    });

    it('shows a non-clickable line at the top of the mobile menu', async () => {
      const fixture = await render({ ...baseUser, name: 'Jane Doe' });
      fixture.nativeElement.querySelector('.mobile-menu-trigger').click();
      fixture.detectChanges();
      await fixture.whenStable();

      const line = document.querySelector('.mat-mdc-menu-panel .menu-welcome');
      expect(line?.textContent?.trim()).toBe('Welcome, Jane');
      expect(line!.closest('a, button')).toBeNull();
    });
  });

  describe('logout', () => {
    it('navigates to login on a successful logout', async () => {
      const { fixture, auth } = await setup();
      vi.spyOn(auth, 'logout').mockReturnValue(of(undefined));
      const clearSessionSpy = vi.spyOn(auth, 'clearSession');
      const router = TestBed.inject(Router);
      const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

      fixture.componentInstance.logout();

      expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Login]);
      expect(clearSessionSpy).not.toHaveBeenCalled();
    });

    it('still clears the session and navigates to login when the server logout call fails', async () => {
      const { fixture, auth } = await setup();
      vi.spyOn(auth, 'logout').mockReturnValue(throwError(() => new Error('network error')));
      const clearSessionSpy = vi.spyOn(auth, 'clearSession');
      const router = TestBed.inject(Router);
      const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

      fixture.componentInstance.logout();

      expect(clearSessionSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Login]);
    });
  });
});
