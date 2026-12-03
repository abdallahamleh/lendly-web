import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Booking } from './booking';
import { environment } from '../../../environments/environment';
import { BookingStatus } from '../enums/booking-status.enum';
import { ItemHandoverMethod } from '../enums/item-handover-method.enum';
import { PacketLeg } from '../enums/packet-leg.enum';
import type { PublicBooking } from '../interfaces/booking.interface';

describe('Booking', () => {
  let service: Booking;
  let httpMock: HttpTestingController;

  const mockBooking: PublicBooking = {
    id: 'b1',
    status: BookingStatus.Pending,
    rentalDays: 3,
    dueAt: null,
    closeReason: null,
    needsAttention: false,
    problemReported: false,
    overdue: false,
    deadline: null,
    handoverPendingBy: null,
    handoverPendingUntil: null,
    rentalFeeCzk: 300,
    lenderPayoutCzk: 270,
    preferredPickupDate: null,
    pickupAddress: null,
    packetaCustomerPickupPointId: null,
    packetaCustomerPickupPointName: null,
    packetaDropoffBarcode: null,
    packetaReturnBarcode: null,
    canDownloadDropoffLabel: false,
    canDownloadReturnLabel: false,
    parcelSimulation: null,
    review: null,
    canReview: false,
    item: {
      id: 'i1',
      title: 'Drill',
      pricePerDayCzk: 100,
      photoUrl: null,
      handoverMethod: ItemHandoverMethod.OversizedHazmat,
    },
    counterparty: { id: 'u1', name: 'Anna', email: null, phoneNumber: null },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Booking);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('request() POSTs to /items/:id/bookings', () => {
    service.request('i1', 3).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/items/i1/bookings`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ days: 3 });
    req.flush({ booking: mockBooking });
  });

  it('request() includes packetaCustomerPickupPointId when provided', () => {
    service.request('i1', 3, '4242').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/items/i1/bookings`);
    expect(req.request.body).toEqual({
      days: 3,
      packetaCustomerPickupPointId: '4242',
    });
    req.flush({ booking: mockBooking });
  });

  it('request() includes packetaCustomerPickupPointName when provided alongside the id', () => {
    service.request('i1', 3, '4242', 'Brno, Z-BOX Main Square').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/items/i1/bookings`);
    expect(req.request.body).toEqual({
      days: 3,
      packetaCustomerPickupPointId: '4242',
      packetaCustomerPickupPointName: 'Brno, Z-BOX Main Square',
    });
    req.flush({ booking: mockBooking });
  });

  it('request() includes preferredPickupDate when provided', () => {
    service.request('i1', 3, undefined, undefined, '2026-11-04').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/items/i1/bookings`);
    expect(req.request.body).toEqual({ days: 3, preferredPickupDate: '2026-11-04' });
    req.flush({ booking: mockBooking });
  });

  it('startCheckout() POSTs to /bookings/:id/checkout', () => {
    let result: { checkoutUrl: string } | undefined;
    service.startCheckout('b1').subscribe((res) => {
      result = res;
    });
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/checkout`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush({ checkoutUrl: 'https://checkout.stripe.com/test' });

    expect(result).toEqual({ checkoutUrl: 'https://checkout.stripe.com/test' });
  });

  it('confirmPayment() POSTs to /bookings/:id/confirm-payment', () => {
    service.confirmPayment('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/confirm-payment`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush({ booking: mockBooking });
  });

  it('getMine() GETs /bookings/mine', () => {
    service.getMine().subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/mine`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush({ bookings: [] });
  });

  it('getIncoming() GETs /bookings/incoming', () => {
    service.getIncoming().subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/incoming`);
    expect(req.request.method).toBe('GET');
    req.flush({ bookings: [] });
  });

  it('accept() POSTs to /bookings/:id/accept', () => {
    service.accept('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/accept`);
    expect(req.request.method).toBe('POST');
    req.flush({ booking: mockBooking });
  });

  it('reject() POSTs to /bookings/:id/reject', () => {
    service.reject('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/reject`);
    expect(req.request.method).toBe('POST');
    req.flush({ booking: mockBooking });
  });

  it('cancel() POSTs to /bookings/:id/cancel', () => {
    service.cancel('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/cancel`);
    expect(req.request.method).toBe('POST');
    req.flush({ booking: mockBooking });
  });

  it('handover() POSTs to /bookings/:id/handover', () => {
    service.handover('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/handover`);
    expect(req.request.method).toBe('POST');
    req.flush({ booking: mockBooking });
  });

  it('returned() POSTs to /bookings/:id/returned', () => {
    service.returned('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/returned`);
    expect(req.request.method).toBe('POST');
    req.flush({ booking: mockBooking });
  });

  it('receivedBack() POSTs to /bookings/:id/received-back', () => {
    service.receivedBack('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/received-back`);
    expect(req.request.method).toBe('POST');
    req.flush({ booking: mockBooking });
  });

  it('simulateParcel() POSTs to /bookings/:id/simulate-parcel', () => {
    service.simulateParcel('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/simulate-parcel`);
    expect(req.request.method).toBe('POST');
    req.flush({ step: 'dropoff_dropped' });
  });

  it('reportProblem() POSTs the message to /bookings/:id/report-problem', () => {
    service.reportProblem('b1', 'Never arrived').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/report-problem`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ message: 'Never arrived' });
    req.flush({ booking: mockBooking });
  });

  it('reportProblem() without a message POSTs an empty body', () => {
    service.reportProblem('b1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/report-problem`);
    expect(req.request.body).toEqual({});
    req.flush({ booking: mockBooking });
  });

  it('review() POSTs the rating and comment to /bookings/:id/review, leaving out a blank comment', () => {
    service.review('b1', 4, 'Worked well').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/review`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ rating: 4, comment: 'Worked well' });
    req.flush({ booking: mockBooking });

    service.review('b1', 5).subscribe();
    const second = httpMock.expectOne(`${environment.apiUrl}/bookings/b1/review`);
    expect(second.request.body).toEqual({ rating: 5 });
    second.flush({ booking: mockBooking });
  });

  it('downloadPacketLabel() GETs the PDF as a blob with the given leg', () => {
    let result: Blob | undefined;
    service.downloadPacketLabel('b1', PacketLeg.Dropoff).subscribe((blob) => {
      result = blob;
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiUrl}/bookings/b1/packet-label` &&
        r.params.get('leg') === 'dropoff',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    req.flush(pdfBlob);

    expect(result).toBe(pdfBlob);
  });
});
