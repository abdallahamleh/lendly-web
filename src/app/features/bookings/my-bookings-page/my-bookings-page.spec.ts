import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, ActivatedRoute, Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { Observable, of, throwError } from 'rxjs';
import { MyBookingsPage } from './my-bookings-page';
import { BookingList } from '../booking-list/booking-list';
import { Auth } from '../../../core/services/auth';
import { Booking } from '../../../core/services/booking';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { BookingFilterTab } from '../../../core/enums/booking-filter-tab.enum';
import { BookingRole } from '../../../core/enums/booking-role.enum';
import { BookingStatus } from '../../../core/enums/booking-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import type {
  BookingListResponse,
  BookingResponse,
  PublicBooking,
} from '../../../core/interfaces/booking.interface';
import { formatDateTime } from '../../../core/utils/date-format';
import type { User } from '../../../core/interfaces/user.interface';

describe('MyBookingsPage', () => {
  const baseBooking: PublicBooking = {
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
    rentalFeeCzk: 300,
    lenderPayoutCzk: 270,
    preferredPickupDate: null,
    pickupAddress: null,
  };

  function make(extra: Partial<PublicBooking> = {}): PublicBooking {
    return { ...baseBooking, ...extra };
  }

  function activatedRouteStub(queryParams: Record<string, string> = {}) {
    return {
      snapshot: {
        queryParamMap: { get: (key: string) => queryParams[key] ?? null },
      },
    };
  }

  async function setup(
    queryParams: Record<string, string> = {},
    {
      isLender = true,
      mine = of({ bookings: [baseBooking] }),
      incoming = of({ bookings: [make({ id: 'o1' })] }),
      confirm = of({ booking: make({ status: BookingStatus.Paid }) }),
    }: {
      isLender?: boolean;
      mine?: Observable<BookingListResponse>;
      incoming?: Observable<BookingListResponse>;
      confirm?: Observable<BookingResponse>;
    } = {},
  ) {
    await TestBed.configureTestingModule({
      imports: [MyBookingsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: activatedRouteStub(queryParams) },
      ],
    }).compileComponents();

    TestBed.inject(Auth).refreshCurrentUser().subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url.endsWith('/auth/me'))
      .flush({ isLender } as User);
    const bookingService = TestBed.inject(Booking);
    vi.spyOn(bookingService, 'getMine').mockReturnValue(mine);
    vi.spyOn(bookingService, 'getIncoming').mockReturnValue(incoming);
    vi.spyOn(bookingService, 'confirmPayment').mockReturnValue(confirm);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(MyBookingsPage);
    fixture.detectChanges();
    await fixture.whenStable();

    const lists = fixture.debugElement
      .queryAll(By.directive(BookingList))
      .map((de) => de.componentInstance as BookingList);
    return {
      fixture,
      lists,
      bookingService,
      alertSpy,
      navigateSpy,
      page: fixture.componentInstance,
    };
  }

  function headings(fixture: { nativeElement: HTMLElement }): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('h1, h2')).map((el) =>
      el.textContent!.trim(),
    );
  }

  it('stacks a Renting list and, for a lender, a Lending list under one "My bookings" heading', async () => {
    const { fixture, lists } = await setup();

    expect(headings(fixture)).toEqual(['My bookings', 'Renting', 'Lending']);
    expect(lists.map((l) => l.role())).toEqual([BookingRole.Customer, BookingRole.Lender]);
    expect(fixture.nativeElement.querySelectorAll('.tabs').length).toBe(2);
  });

  it('fetches each role once, without status filters', async () => {
    const { bookingService, lists } = await setup();

    expect(bookingService.getMine).toHaveBeenCalledTimes(1);
    expect(bookingService.getMine).toHaveBeenCalledWith();
    expect(bookingService.getIncoming).toHaveBeenCalledTimes(1);
    lists[0].selectTab(BookingFilterTab.Past);
    expect(bookingService.getMine).toHaveBeenCalledTimes(1);
  });

  it('shows only the Renting list for a non-lender', async () => {
    const { fixture, lists, bookingService } = await setup({}, { isLender: false });

    expect(headings(fixture)).toEqual(['My bookings', 'Renting']);
    expect(lists.map((l) => l.role())).toEqual([BookingRole.Customer]);
    expect(bookingService.getIncoming).not.toHaveBeenCalled();
  });

  it('lets each section switch tabs on its own', async () => {
    const { lists } = await setup();
    lists[1].selectTab(BookingFilterTab.Past);

    expect(lists[0].activeTab()).toBe(BookingFilterTab.Pending);
    expect(lists[1].activeTab()).toBe(BookingFilterTab.Past);
  });

  it('shows the load error in the section that failed only', async () => {
    const { fixture } = await setup({}, { incoming: throwError(() => new Error('network')) });

    expect(fixture.nativeElement.textContent).toContain(
      'Could not load bookings for your listings.',
    );
    expect(fixture.nativeElement.textContent).not.toContain('Could not load your bookings.');
  });

  describe('?booking=<id>', () => {
    it('opens the tab of the section that owns the booking and scrolls to and focuses it, without an alert', async () => {
      const lent = make({ id: 'lent-1', status: BookingStatus.Active });
      const { lists, alertSpy } = await setup(
        { booking: 'lent-1' },
        { incoming: of({ bookings: [lent] }) },
      );
      const scrollIntoView = vi.fn();
      const focus = vi.fn();
      const setAttribute = vi.fn();
      const getByIdSpy = vi
        .spyOn(TestBed.inject(DOCUMENT), 'getElementById')
        .mockReturnValue({ scrollIntoView, focus, setAttribute } as unknown as HTMLElement);

      expect(lists[1].activeTab()).toBe(BookingFilterTab.Active);
      expect(lists[1].bookings()).toEqual([lent]);
      expect(lists[0].activeTab()).toBe(BookingFilterTab.Pending);
      expect(alertSpy).not.toHaveBeenCalled();
      await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' }));
      expect(setAttribute).toHaveBeenCalledWith('tabindex', '-1');
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(getByIdSpy).toHaveBeenCalledWith('booking-lent-1');
      getByIdSpy.mockRestore();
    });

    it('shows the not-found alert once when neither section has the booking', async () => {
      const { alertSpy } = await setup({ booking: 'missing' });

      expect(alertSpy).toHaveBeenCalledTimes(1);
      expect(alertSpy).toHaveBeenCalledWith(
        "That booking wasn't found in your list.",
        AlertType.Info,
      );
    });

    it('shows the not-found alert for a non-lender when Renting does not have the booking', async () => {
      const { alertSpy } = await setup({ booking: 'missing' }, { isLender: false });

      expect(alertSpy).toHaveBeenCalledWith(
        "That booking wasn't found in your list.",
        AlertType.Info,
      );
    });

    it('does not claim the booking is missing when a section failed to load', async () => {
      const { alertSpy } = await setup(
        { booking: 'missing' },
        { incoming: throwError(() => new Error('network')) },
      );

      expect(alertSpy).not.toHaveBeenCalled();
    });

    it('does not clear the query params for a plain deep link', async () => {
      const { navigateSpy } = await setup({ booking: 'b1' });
      expect(navigateSpy).not.toHaveBeenCalled();
    });
  });

  describe('after an action', () => {
    it('reloads only that section and follows the booking to its new tab', async () => {
      const { lists, bookingService, fixture } = await setup();
      vi.mocked(bookingService.getIncoming).mockReturnValue(
        of({ bookings: [make({ id: 'o1', status: BookingStatus.AwaitingPayment })] }),
      );

      lists[1].reload.emit('o1');
      fixture.detectChanges();

      expect(bookingService.getIncoming).toHaveBeenCalledTimes(2);
      expect(bookingService.getMine).toHaveBeenCalledTimes(1);
      expect(lists[1].activeTab()).toBe(BookingFilterTab.Upcoming);
      expect(lists[0].activeTab()).toBe(BookingFilterTab.Pending);
    });

    it('keeps the current tab when no booking is followed (a failed action or Retry)', async () => {
      const { lists, fixture } = await setup(
        {},
        {
          mine: of({
            bookings: [baseBooking, make({ id: 'c1', status: BookingStatus.Completed })],
          }),
        },
      );
      lists[0].selectTab(BookingFilterTab.Past);

      lists[0].reload.emit(null);
      fixture.detectChanges();

      expect(lists[0].activeTab()).toBe(BookingFilterTab.Past);
    });

    it('shows the not-found alert when a refreshed booking is gone', async () => {
      const { lists, alertSpy, bookingService, fixture } = await setup();
      vi.mocked(bookingService.getMine).mockReturnValue(of({ bookings: [] }));

      lists[0].reload.emit('b1');
      fixture.detectChanges();

      expect(alertSpy).toHaveBeenCalledWith(
        "That booking wasn't found in your list.",
        AlertType.Info,
      );
    });

    it('clears the section and shows the error when the reload fails', async () => {
      const { lists, bookingService, fixture } = await setup();
      vi.mocked(bookingService.getMine).mockReturnValue(throwError(() => new Error('network')));

      lists[0].reload.emit(null);
      fixture.detectChanges();

      expect(lists[0].bookings()).toEqual([]);
      expect(fixture.nativeElement.textContent).toContain(
        'Could not load your bookings. Please try again.',
      );
    });
  });

  describe('?checkout=success&booking=<id>', () => {
    it('confirms the payment before loading Renting, alerts, follows the booking and clears the URL', async () => {
      const paidBooking = make({ id: 'b1', status: BookingStatus.Paid, rentalFeeCzk: 450 });
      const { lists, bookingService, alertSpy, navigateSpy } = await setup(
        { checkout: 'success', booking: 'b1' },
        { confirm: of({ booking: paidBooking }), mine: of({ bookings: [paidBooking] }) },
      );

      expect(bookingService.confirmPayment).toHaveBeenCalledExactlyOnceWith('b1');
      expect(alertSpy).toHaveBeenCalledWith(
        'Paid — 450 Kč reserved, charged at handover',
        AlertType.Success,
      );
      expect(lists[0].activeTab()).toBe(BookingFilterTab.Upcoming);
      expect(lists[1].activeTab()).toBe(BookingFilterTab.Pending);
      expect(navigateSpy).toHaveBeenCalledWith([], { queryParams: {}, replaceUrl: true });
    });

    it('says drop-off for a Z-BOX item', async () => {
      const paidBooking = make({
        id: 'b1',
        status: BookingStatus.Paid,
        rentalFeeCzk: 450,
        item: { ...baseBooking.item, handoverMethod: ItemHandoverMethod.BoxFitting },
      });
      const { alertSpy } = await setup(
        { checkout: 'success', booking: 'b1' },
        { confirm: of({ booking: paidBooking }), mine: of({ bookings: [paidBooking] }) },
      );

      expect(alertSpy).toHaveBeenCalledWith(
        'Paid — 450 Kč reserved, charged at drop-off',
        AlertType.Success,
      );
    });

    it('warns and still loads Renting when confirmPayment fails', async () => {
      const awaiting = make({ id: 'b1', status: BookingStatus.AwaitingPayment });
      const { lists, alertSpy } = await setup(
        { checkout: 'success', booking: 'b1' },
        { confirm: throwError(() => new Error('fail')), mine: of({ bookings: [awaiting] }) },
      );

      expect(alertSpy).toHaveBeenCalledWith(
        "We couldn't confirm your payment yet. If you completed it, it will appear here shortly.",
        AlertType.Warning,
      );
      expect(lists[0].activeTab()).toBe(BookingFilterTab.Upcoming);
    });

    it('does not claim payment when the booking was canceled, and opens Past', async () => {
      const cancelled = make({ id: 'b1', status: BookingStatus.Cancelled });
      const { lists, alertSpy } = await setup(
        { checkout: 'success', booking: 'b1' },
        { confirm: of({ booking: cancelled }), mine: of({ bookings: [cancelled] }) },
      );

      expect(alertSpy).not.toHaveBeenCalledWith(expect.stringContaining('Paid'), AlertType.Success);
      expect(alertSpy).toHaveBeenCalledWith(
        "Payment wasn't applied; any hold on your card was released.",
        AlertType.Warning,
      );
      expect(lists[0].activeTab()).toBe(BookingFilterTab.Past);
    });

    it('does not claim payment while the booking is still awaiting_payment', async () => {
      const awaiting = make({ id: 'b1', status: BookingStatus.AwaitingPayment });
      const { alertSpy } = await setup(
        { checkout: 'success', booking: 'b1' },
        { confirm: of({ booking: awaiting }), mine: of({ bookings: [awaiting] }) },
      );

      expect(alertSpy).not.toHaveBeenCalledWith(expect.stringContaining('Paid'), AlertType.Success);
      expect(alertSpy).toHaveBeenCalledWith(
        "We couldn't confirm your payment yet. If you completed it, it will appear here shortly.",
        AlertType.Warning,
      );
    });

    it('shows the paid alert for a booking already past paid (active), on the Active tab', async () => {
      const active = make({ id: 'b1', status: BookingStatus.Active, rentalFeeCzk: 450 });
      const { lists, alertSpy } = await setup(
        { checkout: 'success', booking: 'b1' },
        { confirm: of({ booking: active }), mine: of({ bookings: [active] }) },
      );

      expect(alertSpy).toHaveBeenCalledWith(
        'Paid — 450 Kč reserved, charged at handover',
        AlertType.Success,
      );
      expect(lists[0].activeTab()).toBe(BookingFilterTab.Active);
    });
  });

  describe('?checkout=cancelled&booking=<id>', () => {
    const DEADLINE = '2026-10-01T10:00:00Z';

    it('does not cancel or confirm, opens Upcoming, and shows the still-pay notice', async () => {
      const awaiting = make({
        id: 'b1',
        status: BookingStatus.AwaitingPayment,
        deadline: DEADLINE,
      });
      const { lists, bookingService, alertSpy } = await setup(
        { checkout: 'cancelled', booking: 'b1' },
        { mine: of({ bookings: [awaiting] }) },
      );
      const cancelSpy = vi.spyOn(bookingService, 'cancel');

      expect(cancelSpy).not.toHaveBeenCalled();
      expect(bookingService.confirmPayment).not.toHaveBeenCalled();
      expect(lists[0].activeTab()).toBe(BookingFilterTab.Upcoming);
      expect(alertSpy).toHaveBeenCalledWith(
        `Payment not completed — you can still pay until ${formatDateTime(DEADLINE)}`,
        AlertType.Info,
      );
    });

    it('still follows Renting and shows the still-pay notice when Lending failed to load', async () => {
      const awaiting = make({
        id: 'b1',
        status: BookingStatus.AwaitingPayment,
        deadline: DEADLINE,
      });
      const { lists, alertSpy } = await setup(
        { checkout: 'cancelled', booking: 'b1' },
        { mine: of({ bookings: [awaiting] }), incoming: throwError(() => new Error('network')) },
      );

      expect(lists[0].activeTab()).toBe(BookingFilterTab.Upcoming);
      expect(alertSpy).toHaveBeenCalledWith(
        `Payment not completed — you can still pay until ${formatDateTime(DEADLINE)}`,
        AlertType.Info,
      );
    });

    it('does not claim the user can still pay once the booking is no longer awaiting payment', async () => {
      const expired = make({ id: 'b1', status: BookingStatus.Cancelled, deadline: DEADLINE });
      const { alertSpy } = await setup(
        { checkout: 'cancelled', booking: 'b1' },
        { mine: of({ bookings: [expired] }) },
      );

      expect(alertSpy).not.toHaveBeenCalled();
    });
  });
});
