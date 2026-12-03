import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Auth } from './auth';
import { environment } from '../../../environments/environment';
import type { User } from '../interfaces/user.interface';
import { AuthProvider } from '../enums/auth-provider.enum';

describe('Auth', () => {
  let service: Auth;
  let httpMock: HttpTestingController;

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

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Auth);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('starts with no current user', () => {
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('register() POSTs credentials and sets currentUser on success', () => {
    service.register('a@b.com', 'password123').subscribe((res) => {
      expect(res.user).toEqual(mockUser);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@b.com', password: 'password123' });
    req.flush({ user: mockUser });

    expect(service.currentUser()).toEqual(mockUser);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('login() POSTs credentials and sets currentUser on success', () => {
    service.login('a@b.com', 'password123').subscribe((res) => {
      expect(res.user).toEqual(mockUser);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@b.com', password: 'password123' });
    req.flush({ user: mockUser });

    expect(service.currentUser()).toEqual(mockUser);
  });

  it('logout() clears currentUser', () => {
    service.register('a@b.com', 'password123').subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/register`).flush({ user: mockUser });
    expect(service.currentUser()).toEqual(mockUser);

    service.logout().subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/logout`);
    expect(req.request.method).toBe('POST');
    req.flush({});

    expect(service.currentUser()).toBeNull();
  });

  it('refreshCurrentUser() sets currentUser when a session exists', () => {
    service.refreshCurrentUser().subscribe((user) => {
      expect(user).toEqual(mockUser);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
    expect(req.request.method).toBe('GET');
    req.flush(mockUser);

    expect(service.currentUser()).toEqual(mockUser);
  });

  it('refreshCurrentUser() resolves to null when there is no session (401)', () => {
    service.refreshCurrentUser().subscribe((user) => {
      expect(user).toBeNull();
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(service.currentUser()).toBeNull();
  });

  it('refreshCurrentUser() leaves currentUser unchanged on a 500', () => {
    service.refreshCurrentUser().subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/me`).flush(mockUser);
    service.refreshCurrentUser().subscribe((user) => expect(user).toBeNull());

    httpMock
      .expectOne(`${environment.apiUrl}/auth/me`)
      .flush('boom', { status: 500, statusText: 'Server Error' });

    expect(service.currentUser()).toEqual(mockUser);
  });

  it('forgotPassword() POSTs the email', () => {
    service.forgotPassword('a@b.com').subscribe((res) => {
      expect(res.message).toBe('ok');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/forgot-password`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@b.com' });
    req.flush({ message: 'ok' });
  });

  it('resetPassword() POSTs the token and new password', () => {
    service.resetPassword('tok123', 'newpass123').subscribe((res) => {
      expect(res.message).toBe('ok');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/reset-password`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ token: 'tok123', newPassword: 'newpass123' });
    req.flush({ message: 'ok' });
  });

  it('verifyEmail() POSTs the token', () => {
    service.verifyEmail('tok123').subscribe((res) => {
      expect(res.message).toBe('ok');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/verify-email`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ token: 'tok123' });
    req.flush({ message: 'ok' });
  });

  it('loginWithGoogle() POSTs the ID token and sets currentUser', () => {
    service.loginWithGoogle('google-id-token').subscribe((res) => {
      expect(res.user).toEqual(mockUser);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/google`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ idToken: 'google-id-token' });
    req.flush({ user: mockUser });

    expect(service.currentUser()).toEqual(mockUser);
  });

  it('completeOnboarding() POSTs the profile and sets currentUser', () => {
    const onboardedUser: User = {
      ...mockUser,
      name: 'Anna',
      isLender: true,
      phoneNumber: '+420123456789',
      isOnboarded: true,
    };

    service.completeOnboarding('Anna', true, '+420123456789', true).subscribe((res) => {
      expect(res.user).toEqual(onboardedUser);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/users/onboarding`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      name: 'Anna',
      isLender: true,
      phoneNumber: '+420123456789',
      tosAccepted: true,
    });
    req.flush({ user: onboardedUser });

    expect(service.currentUser()).toEqual(onboardedUser);
  });

  it('updateProfile() PATCHes the profile and sets currentUser', () => {
    const updatedUser: User = { ...mockUser, name: 'Anna', phoneNumber: '+420123456789' };

    service.updateProfile('Anna', '+420123456789').subscribe((res) => {
      expect(res.user).toEqual(updatedUser);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/users/me`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ name: 'Anna', phoneNumber: '+420123456789' });
    req.flush({ user: updatedUser });

    expect(service.currentUser()).toEqual(updatedUser);
  });

  it('changePassword() POSTs the password change and does not touch currentUser', () => {
    service.changePassword('oldPassword123', 'newPassword456').subscribe((res) => {
      expect(res.message).toBeTypeOf('string');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/change-password`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      currentPassword: 'oldPassword123',
      newPassword: 'newPassword456',
    });
    req.flush({ message: 'Password changed.' });

    expect(service.currentUser()).toBeNull();
  });

  it('resendVerificationEmail() POSTs with an empty body', () => {
    service.resendVerificationEmail().subscribe((res) => {
      expect(res.message).toBeTypeOf('string');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/resend-verification`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush({ message: 'Verification email sent.' });
  });

  it('becomeLender() POSTs with an empty body and sets currentUser', () => {
    const lenderUser: User = { ...mockUser, isLender: true };

    service.becomeLender().subscribe((res) => {
      expect(res.user).toEqual(lenderUser);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/users/me/become-lender`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush({ user: lenderUser });

    expect(service.currentUser()).toEqual(lenderUser);
  });

  it('setDefaultPickupPoint() POSTs the Z-BOX and sets currentUser', () => {
    const updated: User = {
      ...mockUser,
      packetaDefaultPickupPointId: '4242',
      packetaDefaultPickupPointName: 'Brno, Z-BOX Main Square',
    };

    service.setDefaultPickupPoint('4242', 'Brno, Z-BOX Main Square').subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/users/me/packeta-pickup-point`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      pickupPointId: '4242',
      pickupPointName: 'Brno, Z-BOX Main Square',
    });
    req.flush({ user: updated });

    expect(service.currentUser()).toEqual(updated);
  });
});
