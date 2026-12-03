import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  BookingResponse,
  BookingListResponse,
  CheckoutResponse,
} from '../interfaces/booking.interface';
import type { ParcelSimulationStep } from '../enums/parcel-simulation-step.enum';
import type { PacketLeg } from '../enums/packet-leg.enum';

@Service()
export class Booking {
  private http = inject(HttpClient);

  request(
    itemId: string,
    days: number,
    pickupPointId?: string,
    pickupPointName?: string,
    // 'YYYY-MM-DD'; left out means "to be agreed over text".
    preferredPickupDate?: string,
  ): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${environment.apiUrl}/items/${itemId}/bookings`, {
      days,
      ...(pickupPointId ? { packetaCustomerPickupPointId: pickupPointId } : {}),
      ...(pickupPointName ? { packetaCustomerPickupPointName: pickupPointName } : {}),
      ...(preferredPickupDate ? { preferredPickupDate } : {}),
    });
  }

  startCheckout(id: string): Observable<CheckoutResponse> {
    return this.http.post<CheckoutResponse>(`${environment.apiUrl}/bookings/${id}/checkout`, {});
  }

  confirmPayment(id: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(
      `${environment.apiUrl}/bookings/${id}/confirm-payment`,
      {},
    );
  }

  downloadPacketLabel(bookingId: string, leg: PacketLeg): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/bookings/${bookingId}/packet-label`, {
      params: { leg },
      responseType: 'blob',
    });
  }

  getMine(): Observable<BookingListResponse> {
    return this.http.get<BookingListResponse>(`${environment.apiUrl}/bookings/mine`);
  }

  getIncoming(): Observable<BookingListResponse> {
    return this.http.get<BookingListResponse>(`${environment.apiUrl}/bookings/incoming`);
  }

  accept(id: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${environment.apiUrl}/bookings/${id}/accept`, {});
  }

  reject(id: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${environment.apiUrl}/bookings/${id}/reject`, {});
  }

  cancel(id: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${environment.apiUrl}/bookings/${id}/cancel`, {});
  }

  handover(id: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${environment.apiUrl}/bookings/${id}/handover`, {});
  }

  returned(id: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${environment.apiUrl}/bookings/${id}/returned`, {});
  }

  receivedBack(id: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(
      `${environment.apiUrl}/bookings/${id}/received-back`,
      {},
    );
  }

  simulateParcel(id: string): Observable<{ step: ParcelSimulationStep }> {
    return this.http.post<{ step: ParcelSimulationStep }>(
      `${environment.apiUrl}/bookings/${id}/simulate-parcel`,
      {},
    );
  }

  reportProblem(id: string, message?: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(
      `${environment.apiUrl}/bookings/${id}/report-problem`,
      message ? { message } : {},
    );
  }

  review(id: string, rating: number, comment?: string): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${environment.apiUrl}/bookings/${id}/review`, {
      rating,
      ...(comment ? { comment } : {}),
    });
  }
}
