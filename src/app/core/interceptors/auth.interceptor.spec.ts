import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { environment } from '../../../environments/environment';
import { AppRoutes } from '../enums/routes.enum';
import { Auth } from '../services/auth';
import type { User } from '../interfaces/user.interface';
import { AuthProvider } from '../enums/auth-provider.enum';

const mockUser: User = {
  id: '1',
  email: 'a@b.com',
  name: 'Anna',
  emailVerified: true,
  isLender: false,
  phoneNumber: null,
  isOnboarded: true,
  authProvider: AuthProvider.Local,
  packetaDefaultPickupPointId: null,
  packetaDefaultPickupPointName: null,
  isAdmin: false,
};

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  let auth: Auth;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    auth = TestBed.inject(Auth);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('adds withCredentials to API requests', () => {
    http.get(`${environment.apiUrl}/auth/me`).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
    expect(req.request.withCredentials).toBe(true);
    req.flush({});
  });

  it('does not add withCredentials to non-API requests', () => {
    http.get('/assets/config.json').subscribe();

    const req = httpMock.expectOne('/assets/config.json');
    expect(req.request.withCredentials).toBe(false);
    req.flush({});
  });

  it('redirects to /login on a 401 from a non-auth endpoint', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get(`${environment.apiUrl}/listings`).subscribe({ error: () => {} });

    const req = httpMock.expectOne(`${environment.apiUrl}/listings`);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Login], {
      queryParams: { returnUrl: router.url },
    });
  });

  it('does not add a returnUrl when already on /login', () => {
    vi.spyOn(router, 'url', 'get').mockReturnValue('/login?returnUrl=%2Fhome');
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get(`${environment.apiUrl}/listings`).subscribe({ error: () => {} });

    httpMock
      .expectOne(`${environment.apiUrl}/listings`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Login], {});
  });

  it('clears the client-side session (Auth.currentUser() becomes null) on a 401 from a non-auth endpoint', () => {
    auth.refreshCurrentUser().subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/me`).flush(mockUser);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const clearSessionSpy = vi.spyOn(auth, 'clearSession');

    http.get(`${environment.apiUrl}/listings`).subscribe({ error: () => {} });

    const req = httpMock.expectOne(`${environment.apiUrl}/listings`);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(clearSessionSpy).toHaveBeenCalled();
    expect(auth.currentUser()).toBeNull();
  });

  it('does not redirect on a 401 from /auth/login or /auth/google', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    for (const path of ['/auth/login', '/auth/google']) {
      http.post(`${environment.apiUrl}${path}`, {}).subscribe({ error: () => {} });
      httpMock
        .expectOne(`${environment.apiUrl}${path}`)
        .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    }

    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('redirects with returnUrl on a 401 from an authed /auth/ endpoint such as change-password', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.post(`${environment.apiUrl}/auth/change-password`, {}).subscribe({ error: () => {} });

    httpMock
      .expectOne(`${environment.apiUrl}/auth/change-password`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Login], {
      queryParams: { returnUrl: router.url },
    });
  });

  it('redirects on a 401 even when a non-auth request has "/auth/login" inside its query string', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get(`${environment.apiUrl}/listings?q=/auth/login`).subscribe({ error: () => {} });

    const req = httpMock.expectOne(`${environment.apiUrl}/listings?q=/auth/login`);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Login], {
      queryParams: { returnUrl: router.url },
    });
  });
});
