import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Connect } from './connect';
import { Alert } from './alert';
import { AlertType } from '../enums/alert-type.enum';
import { environment } from '../../../environments/environment';

describe('Connect', () => {
  let service: Connect;
  let httpMock: HttpTestingController;
  const assign = vi.fn();
  const show = vi.fn();

  beforeEach(() => {
    assign.mockReset();
    show.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // location.assign can't be spied on the real document.
        { provide: DOCUMENT, useValue: { location: { assign } } },
        { provide: Alert, useValue: { show } },
      ],
    });
    service = TestBed.inject(Connect);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getStatus() GETs /connect/status', () => {
    service.getStatus().subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/connect/status`);
    expect(req.request.method).toBe('GET');
    req.flush({ hasAccount: true, payoutsEnabled: false });
  });

  it('startOnboarding() POSTs to /connect/onboarding and redirects to Stripe', () => {
    service.startOnboarding().subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/connect/onboarding`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush({ url: 'https://connect.stripe.com/setup/test' });

    expect(assign).toHaveBeenCalledWith('https://connect.stripe.com/setup/test');
  });

  it('startOnboarding() shows the error alert and errors on failure', () => {
    const error = vi.fn();
    service.startOnboarding().subscribe({ error });
    httpMock
      .expectOne(`${environment.apiUrl}/connect/onboarding`)
      .flush('boom', { status: 500, statusText: 'Server Error' });

    expect(assign).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
    expect(show).toHaveBeenCalledWith(
      'Could not start payout setup. Please try again.',
      AlertType.Error,
    );
  });
});
