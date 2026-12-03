import { Service, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { AuthResponse, MessageResponse, User } from '../interfaces/user.interface';

@Service()
export class Auth {
  private http = inject(HttpClient);

  private _currentUser = signal<User | null>(null);
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this._currentUser() !== null);

  register(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/register`, { email, password })
      .pipe(tap((res) => this._currentUser.set(res.user)));
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/login`, { email, password })
      .pipe(tap((res) => this._currentUser.set(res.user)));
  }

  logout(): Observable<void> {
    return this.http
      .post<void>(`${environment.apiUrl}/auth/logout`, {})
      .pipe(tap(() => this._currentUser.set(null)));
  }

  // Clears the session client-side only (a failed logout, or a 401).
  clearSession(): void {
    this._currentUser.set(null);
  }

  // Reads the session user. A failed request leaves currentUser as it is,
  // so a network blip doesn't log anyone out (a 401 goes through the interceptor).
  refreshCurrentUser(): Observable<User | null> {
    return this.http.get<User | null>(`${environment.apiUrl}/auth/me`).pipe(
      tap((user) => this._currentUser.set(user)),
      catchError(() => of(null)),
    );
  }

  forgotPassword(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${environment.apiUrl}/auth/forgot-password`, { email });
  }

  resetPassword(token: string, newPassword: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${environment.apiUrl}/auth/reset-password`, {
      token,
      newPassword,
    });
  }

  verifyEmail(token: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${environment.apiUrl}/auth/verify-email`, { token });
  }

  loginWithGoogle(idToken: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/google`, { idToken })
      .pipe(tap((res) => this._currentUser.set(res.user)));
  }

  completeOnboarding(
    name: string,
    isLender: boolean,
    phoneNumber: string,
    tosAccepted: boolean,
  ): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/users/onboarding`, {
        name,
        isLender,
        phoneNumber,
        tosAccepted,
      })
      .pipe(tap((res) => this._currentUser.set(res.user)));
  }

  updateProfile(name: string, phoneNumber: string): Observable<AuthResponse> {
    return this.http
      .patch<AuthResponse>(`${environment.apiUrl}/users/me`, { name, phoneNumber })
      .pipe(tap((res) => this._currentUser.set(res.user)));
  }

  // One-way: there's no way back to customer-only.
  becomeLender(): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/users/me/become-lender`, {})
      .pipe(tap((res) => this._currentUser.set(res.user)));
  }

  setDefaultPickupPoint(pickupPointId: string, pickupPointName: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/users/me/packeta-pickup-point`, {
        pickupPointId,
        pickupPointName,
      })
      .pipe(tap((res) => this._currentUser.set(res.user)));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${environment.apiUrl}/auth/change-password`, {
      currentPassword,
      newPassword,
    });
  }

  resendVerificationEmail(): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${environment.apiUrl}/auth/resend-verification`, {});
  }
}
