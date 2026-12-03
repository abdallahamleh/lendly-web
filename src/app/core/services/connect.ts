import { Service, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Alert } from './alert';
import { AlertType } from '../enums/alert-type.enum';
import { apiErrorMessage } from '../utils/api-error-message';
import type { ConnectOnboardingResponse, ConnectStatus } from '../interfaces/connect.interface';

const ONBOARDING_ERROR_MESSAGE = 'Could not start payout setup. Please try again.';

@Service()
export class Connect {
  private http = inject(HttpClient);
  private alert = inject(Alert);
  private document = inject(DOCUMENT);

  getStatus(): Observable<ConnectStatus> {
    return this.http.get<ConnectStatus>(`${environment.apiUrl}/connect/status`);
  }

  // Sends the lender to Stripe's hosted onboarding (Stripe returns to /connect/return).
  // On failure it shows the error alert and errors, so callers only reset their button.
  startOnboarding(): Observable<void> {
    return this.http
      .post<ConnectOnboardingResponse>(`${environment.apiUrl}/connect/onboarding`, {})
      .pipe(
        map((res) => this.document.location.assign(res.url)),
        catchError((err: unknown) => {
          this.alert.show(apiErrorMessage(err, ONBOARDING_ERROR_MESSAGE), AlertType.Error);
          return throwError(() => err);
        }),
      );
  }
}
