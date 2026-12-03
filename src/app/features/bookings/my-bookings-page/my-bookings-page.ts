import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { Booking } from '../../../core/services/booking';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { BookingRole } from '../../../core/enums/booking-role.enum';
import { BookingStatus } from '../../../core/enums/booking-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { formatDateTime } from '../../../core/utils/date-format';
import { BookingList } from '../booking-list/booking-list';
import type { BookingListState, PublicBooking } from '../../../core/interfaces/booking.interface';

const CHECKOUT_QUERY_PARAM = 'checkout';
const BOOKING_QUERY_PARAM = 'booking';
const CHECKOUT_SUCCESS_VALUE = 'success';
const CHECKOUT_CANCELLED_VALUE = 'cancelled';

const BOOKING_NOT_FOUND_MESSAGE = "That booking wasn't found in your list.";
const CHECKOUT_CONFIRM_ERROR_MESSAGE =
  "We couldn't confirm your payment yet. If you completed it, it will appear here shortly.";
const CHECKOUT_NOT_APPLIED_MESSAGE = "Payment wasn't applied; any hold on your card was released.";

// Statuses in which the rental fee has been paid (authorized).
const PAID_OR_LATER_STATUSES: BookingStatus[] = [
  BookingStatus.Paid,
  BookingStatus.HandedOver,
  BookingStatus.Active,
  BookingStatus.Returning,
  BookingStatus.Completed,
];

const INITIAL_STATE: BookingListState = { bookings: null, loading: true, error: false };

// Renting and (for lenders) Lending on one page; each section is fetched once and split into tabs.
@Component({
  selector: 'app-my-bookings-page',
  imports: [BookingList],
  templateUrl: './my-bookings-page.html',
  styleUrl: './my-bookings-page.scss',
})
export class MyBookingsPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(Auth);
  private alert = inject(Alert);
  private bookingService = inject(Booking);
  private document = inject(DOCUMENT);

  protected readonly BookingRole = BookingRole;
  protected readonly isLender = computed(() => this.auth.currentUser()?.isLender ?? false);

  protected readonly sections = {
    [BookingRole.Customer]: signal(INITIAL_STATE),
    [BookingRole.Lender]: signal(INITIAL_STATE),
  };
  // The booking the page follows: the `?booking=` link, then the last acted-on one.
  protected readonly focusId = signal<string | null>(null);

  ngOnInit(): void {
    const bookingId = this.route.snapshot.queryParamMap.get(BOOKING_QUERY_PARAM);
    const checkout = this.route.snapshot.queryParamMap.get(CHECKOUT_QUERY_PARAM);
    if (checkout) {
      this.router.navigate([], { queryParams: {}, replaceUrl: true });
    }
    this.focusId.set(bookingId);

    // After a Stripe success return, confirm the payment before loading Renting.
    const renting$ =
      bookingId && checkout === CHECKOUT_SUCCESS_VALUE
        ? this.confirmCheckout(bookingId).pipe(switchMap(() => this.fetch(BookingRole.Customer)))
        : this.fetch(BookingRole.Customer);
    const loads = this.isLender() ? [renting$, this.fetch(BookingRole.Lender)] : [renting$];

    forkJoin(loads).subscribe((lists) => {
      if (!bookingId) return;
      // Follow the sections that loaded; a failed one may hold the booking, so no "not found" then.
      const loaded = lists.filter((list): list is PublicBooking[] => list !== null);
      const booking = this.follow(bookingId, loaded.flat(), loaded.length === lists.length);
      if (
        checkout === CHECKOUT_CANCELLED_VALUE &&
        booking?.status === BookingStatus.AwaitingPayment &&
        booking.deadline
      ) {
        this.alert.show(
          `Payment not completed — you can still pay until ${formatDateTime(booking.deadline)}`,
          AlertType.Info,
        );
      }
    });
  }

  // After an action, Refresh or Retry: reload that section and follow the booking.
  protected reload(role: BookingRole, bookingId: string | null): void {
    this.focusId.set(bookingId);
    this.fetch(role).subscribe((bookings) => {
      if (bookings && bookingId) this.follow(bookingId, bookings);
    });
  }

  private fetch(role: BookingRole): Observable<PublicBooking[] | null> {
    const section = this.sections[role];
    section.update((s) => ({ ...s, loading: true, error: false }));
    const request =
      role === BookingRole.Customer
        ? this.bookingService.getMine()
        : this.bookingService.getIncoming();
    return request.pipe(
      map((res) => res.bookings),
      tap((bookings) => section.set({ bookings, loading: false, error: false })),
      catchError(() => {
        section.set({ bookings: [], loading: false, error: true });
        return of(null);
      }),
    );
  }

  // Scrolls to and focuses the booking (the list has already switched to its tab), or says it's gone.
  private follow(
    bookingId: string,
    bookings: PublicBooking[],
    alertIfMissing = true,
  ): PublicBooking | undefined {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) {
      if (alertIfMissing) this.alert.show(BOOKING_NOT_FOUND_MESSAGE, AlertType.Info);
      return undefined;
    }
    setTimeout(() => {
      const card = this.document.getElementById(`booking-${bookingId}`);
      if (!card) return;
      card.setAttribute('tabindex', '-1');
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'center' });
    });
    return booking;
  }

  private confirmCheckout(bookingId: string): Observable<unknown> {
    return this.bookingService.confirmPayment(bookingId).pipe(
      tap(({ booking }) => {
        if (PAID_OR_LATER_STATUSES.includes(booking.status)) {
          const chargedAt =
            booking.item.handoverMethod === ItemHandoverMethod.BoxFitting ? 'drop-off' : 'handover';
          this.alert.show(
            `Paid — ${booking.rentalFeeCzk} Kč reserved, charged at ${chargedAt}`,
            AlertType.Success,
          );
        } else if (booking.status === BookingStatus.Cancelled) {
          this.alert.show(CHECKOUT_NOT_APPLIED_MESSAGE, AlertType.Warning);
        } else {
          this.alert.show(CHECKOUT_CONFIRM_ERROR_MESSAGE, AlertType.Warning);
        }
      }),
      catchError(() => {
        this.alert.show(CHECKOUT_CONFIRM_ERROR_MESSAGE, AlertType.Warning);
        return of(null);
      }),
    );
  }
}
