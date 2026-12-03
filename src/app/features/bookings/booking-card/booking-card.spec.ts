import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { provideHttpClient, HttpErrorResponse } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError, NEVER, type Observable } from 'rxjs';
import type { MockInstance } from 'vitest';
import { BookingCard } from './booking-card';
import { Booking } from '../../../core/services/booking';
import { Alert } from '../../../core/services/alert';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import { BookingRole } from '../../../core/enums/booking-role.enum';
import { BookingStatus } from '../../../core/enums/booking-status.enum';
import { CloseReason } from '../../../core/enums/close-reason.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { ParcelSimulationStep } from '../../../core/enums/parcel-simulation-step.enum';
import { PacketLeg } from '../../../core/enums/packet-leg.enum';
import { formatDateTime, formatTime } from '../../../core/utils/date-format';
import type { BookingResponse, PublicBooking } from '../../../core/interfaces/booking.interface';

const DEADLINE = '2026-10-01T10:00:00Z';
const DUE = '2026-10-08T10:00:00Z';
const WHEN = formatDateTime(DEADLINE);
const DUE_WHEN = formatDateTime(DUE);
const PENDING_UNTIL = '2026-10-01T08:10:00Z';
const PENDING_TIME = formatTime(PENDING_UNTIL);

const Parcel = ItemHandoverMethod.BoxFitting;
const InPerson = ItemHandoverMethod.OversizedHazmat;
const { Customer, Lender } = BookingRole;

const baseBooking: PublicBooking = {
  id: 'b1',
  status: BookingStatus.Pending,
  rentalDays: 3,
  dueAt: DUE,
  closeReason: null,
  needsAttention: false,
  problemReported: false,
  overdue: false,
  deadline: DEADLINE,
  handoverPendingBy: null,
  handoverPendingUntil: null,
  rentalFeeCzk: 300,
  lenderPayoutCzk: 270,
  preferredPickupDate: null,
  pickupAddress: null,
  packetaCustomerPickupPointId: 'pp1',
  packetaCustomerPickupPointName: 'Z-BOX Brno Hlavní',
  packetaDropoffBarcode: null,
  packetaReturnBarcode: null,
  canDownloadDropoffLabel: false,
  canDownloadReturnLabel: false,
  parcelSimulation: null,
  review: null,
  canReview: false,
  item: { id: 'i1', title: 'Drill', pricePerDayCzk: 100, photoUrl: null, handoverMethod: InPerson },
  counterparty: { id: 'u1', name: 'Anna', email: null, phoneNumber: null },
};

function make(
  status: BookingStatus,
  method: ItemHandoverMethod,
  extra: Partial<PublicBooking> = {},
): PublicBooking {
  return {
    ...baseBooking,
    status,
    item: { ...baseBooking.item, handoverMethod: method },
    ...extra,
  };
}

async function setup(booking: PublicBooking, role: BookingRole, { stubDocument = false } = {}) {
  // `location` is unforgeable in jsdom, so Pay now's redirect is observed
  // through a component-level DOCUMENT stub (see connect-page.spec.ts).
  const assign = vi.fn();
  if (stubDocument) {
    TestBed.overrideComponent(BookingCard, {
      add: { providers: [{ provide: DOCUMENT, useValue: { location: { assign } } }] },
    });
  }
  await TestBed.configureTestingModule({
    imports: [BookingCard],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  }).compileComponents();

  const fixture = TestBed.createComponent(BookingCard);
  fixture.componentRef.setInput('booking', booking);
  fixture.componentRef.setInput('role', role);
  const bookingService = TestBed.inject(Booking);
  const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
  const emitSpy = vi.spyOn(fixture.componentInstance.actionCompleted, 'emit');
  fixture.detectChanges();
  await fixture.whenStable();

  return {
    fixture,
    component: fixture.componentInstance,
    bookingService,
    alertSpy,
    emitSpy,
    assign,
  };
}

function el(fixture: { nativeElement: HTMLElement }): HTMLElement {
  return fixture.nativeElement;
}

function buttonTexts(fixture: { nativeElement: HTMLElement }): string[] {
  return Array.from(el(fixture).querySelectorAll('.actions button')).map(
    (b) => b.textContent?.trim() ?? '',
  );
}

function statusText(fixture: { nativeElement: HTMLElement }): string {
  return Array.from(el(fixture).querySelectorAll('.status'))
    .map((p) => p.textContent?.trim() ?? '')
    .join(' | ');
}

function click(fixture: { nativeElement: HTMLElement }, label: string): void {
  const button = Array.from<HTMLButtonElement>(
    el(fixture).querySelectorAll('.actions button'),
  ).find((b) => b.textContent?.trim() === label);
  if (!button) throw new Error(`No "${label}" button`);
  button.click();
}

describe('BookingCard', () => {
  interface Case {
    name: string;
    booking: PublicBooking;
    role: BookingRole;
    text: string[];
    actions: string[];
  }

  const cases: Case[] = [
    {
      name: 'pending · customer',
      booking: make(BookingStatus.Pending, InPerson),
      role: Customer,
      text: ['3 days · 300 Kč', `Waiting for the lender — until ${WHEN}`],
      actions: ['Cancel booking'],
    },
    {
      name: 'pending · lender',
      booking: make(BookingStatus.Pending, InPerson),
      role: Lender,
      text: [`3 days · payout 270 Kč · respond by ${WHEN}`],
      actions: ['Accept', 'Decline'],
    },
    {
      name: 'awaiting_payment · customer',
      booking: make(BookingStatus.AwaitingPayment, Parcel),
      role: Customer,
      text: ['3 days · 300 Kč', `Accepted — pay by ${WHEN}`],
      actions: ['Pay now', 'Cancel booking'],
    },
    {
      name: 'awaiting_payment · lender',
      booking: make(BookingStatus.AwaitingPayment, Parcel),
      role: Lender,
      text: [`Waiting for payment until ${WHEN}`],
      actions: ['Cancel booking'],
    },
    {
      name: 'paid · parcel · customer',
      booking: make(BookingStatus.Paid, Parcel),
      role: Customer,
      text: [`Paid — 300 Kč reserved. Ships to Z-BOX Brno Hlavní by ${WHEN}`],
      actions: ['Cancel booking'],
    },
    {
      name: 'paid · parcel · lender',
      booking: make(BookingStatus.Paid, Parcel, {
        packetaDropoffBarcode: 'Z123',
        canDownloadDropoffLabel: true,
      }),
      role: Lender,
      text: ['Packet code: Z123', `Drop it into any Z-BOX by ${WHEN}`],
      actions: ['Download label', 'Cancel booking'],
    },
    {
      name: 'paid · parcel · lender, label not ready',
      booking: make(BookingStatus.Paid, Parcel),
      role: Lender,
      text: [`Drop it into any Z-BOX by ${WHEN}`],
      actions: ['Cancel booking'],
    },
    {
      name: 'paid · in person · customer',
      booking: make(BookingStatus.Paid, InPerson),
      role: Customer,
      text: [`300 Kč reserved — charged when you both confirm the handover`, `Meet by ${WHEN}`],
      actions: ["I've picked it up", 'Cancel booking'],
    },
    {
      name: 'paid · in person · lender',
      booking: make(BookingStatus.Paid, InPerson),
      role: Lender,
      text: [`Meet by ${WHEN}`],
      actions: ['I handed it over', 'Cancel booking'],
    },
    {
      name: 'paid · in person · lender, my tap pending',
      booking: make(BookingStatus.Paid, InPerson, {
        handoverPendingBy: Lender,
        handoverPendingUntil: PENDING_UNTIL,
      }),
      role: Lender,
      text: [`Meet by ${WHEN}`, `Waiting for the customer to confirm — until ${PENDING_TIME}`],
      actions: ['Refresh', 'Cancel booking'],
    },
    {
      name: 'paid · in person · customer, my tap pending',
      booking: make(BookingStatus.Paid, InPerson, {
        handoverPendingBy: Customer,
        handoverPendingUntil: PENDING_UNTIL,
      }),
      role: Customer,
      text: [
        `300 Kč reserved — charged when you both confirm the handover`,
        `Meet by ${WHEN}`,
        `Waiting for the lender to confirm — until ${PENDING_TIME}`,
      ],
      actions: ['Refresh', 'Cancel booking'],
    },
    {
      name: 'paid · in person · customer, lender tapped',
      booking: make(BookingStatus.Paid, InPerson, {
        handoverPendingBy: Lender,
        handoverPendingUntil: PENDING_UNTIL,
      }),
      role: Customer,
      text: [
        `300 Kč reserved — charged when you both confirm the handover`,
        `Meet by ${WHEN}`,
        `The lender confirmed the handover — confirm until ${PENDING_TIME}`,
      ],
      actions: ["I've picked it up", 'Cancel booking'],
    },
    {
      name: 'paid · in person · lender, customer tapped',
      booking: make(BookingStatus.Paid, InPerson, {
        handoverPendingBy: Customer,
        handoverPendingUntil: PENDING_UNTIL,
      }),
      role: Lender,
      text: [
        `Meet by ${WHEN}`,
        `The customer confirmed the handover — confirm until ${PENDING_TIME}`,
      ],
      actions: ['I handed it over', 'Cancel booking'],
    },
    {
      name: 'handed_over · customer',
      booking: make(BookingStatus.HandedOver, Parcel),
      role: Customer,
      text: ['On its way to Z-BOX Brno Hlavní — your 3 days start when you collect it'],
      actions: ['Report a problem'],
    },
    {
      name: 'handed_over · lender',
      booking: make(BookingStatus.HandedOver, Parcel),
      role: Lender,
      text: ['Shipped — 300 Kč rental', 'On its way to the customer'],
      actions: ['Report a problem'],
    },
    {
      name: 'active · parcel · customer',
      booking: make(BookingStatus.Active, Parcel, {
        packetaReturnBarcode: 'R456',
        canDownloadReturnLabel: true,
      }),
      role: Customer,
      text: [`Due back ${DUE_WHEN}`, 'Return code: R456'],
      actions: ['Download label', 'Report a problem'],
    },
    {
      name: 'active · parcel · lender',
      booking: make(BookingStatus.Active, Parcel),
      role: Lender,
      text: [`Rented out — due back ${DUE_WHEN}`],
      actions: ['Report a problem'],
    },
    {
      name: 'active · in person · customer',
      booking: make(BookingStatus.Active, InPerson),
      role: Customer,
      text: [`Due back ${DUE_WHEN}`],
      actions: ['I returned it', 'Report a problem'],
    },
    {
      name: 'active · in person · lender',
      booking: make(BookingStatus.Active, InPerson),
      role: Lender,
      text: [`Rented out — due back ${DUE_WHEN}`],
      actions: ['I got it back', 'Report a problem'],
    },
    {
      name: 'returning · parcel · customer',
      booking: make(BookingStatus.Returning, Parcel),
      role: Customer,
      text: ['On its way back'],
      actions: ['Report a problem'],
    },
    {
      name: 'returning · parcel · lender',
      booking: make(BookingStatus.Returning, Parcel),
      role: Lender,
      text: ['On its way back'],
      actions: ['Report a problem'],
    },
    {
      name: 'returning · in person · customer',
      booking: make(BookingStatus.Returning, InPerson),
      role: Customer,
      text: ['Returned — waiting for the lender'],
      actions: ['Report a problem'],
    },
    {
      name: 'returning · in person · lender',
      booking: make(BookingStatus.Returning, InPerson),
      role: Lender,
      text: ['The customer marked it returned'],
      actions: ['I got it back', 'Report a problem'],
    },
    {
      name: 'completed · customer',
      booking: make(BookingStatus.Completed, InPerson),
      role: Customer,
      text: ['Completed'],
      actions: [],
    },
    {
      name: 'completed · lender',
      booking: make(BookingStatus.Completed, Parcel),
      role: Lender,
      text: ['Completed', 'Payout 270 Kč on its way'],
      actions: [],
    },
    {
      name: 'completed · lender, payout failed (flagged)',
      booking: make(BookingStatus.Completed, InPerson, { needsAttention: true }),
      role: Lender,
      text: ['Completed', 'Payout delayed — Lendly is on it'],
      actions: [],
    },
    {
      name: 'rejected · customer',
      booking: make(BookingStatus.Rejected, InPerson, {
        closeReason: CloseReason.OtherRequestAccepted,
      }),
      role: Customer,
      text: ['The lender accepted another request'],
      actions: [],
    },
    {
      name: 'rejected · lender, own decline',
      booking: make(BookingStatus.Rejected, InPerson, { closeReason: CloseReason.Declined }),
      role: Lender,
      text: ['You declined this request'],
      actions: [],
    },
    {
      name: 'canceled · lender',
      booking: make(BookingStatus.Cancelled, Parcel, { closeReason: CloseReason.PaymentExpired }),
      role: Lender,
      text: ['Not paid in time'],
      actions: [],
    },
    {
      name: 'rejected · lender, own timeout',
      booking: make(BookingStatus.Rejected, InPerson, { closeReason: CloseReason.DecisionExpired }),
      role: Lender,
      text: ["You didn't respond in time"],
      actions: [],
    },
    {
      name: 'canceled · customer, payment expired',
      booking: make(BookingStatus.Cancelled, InPerson, { closeReason: CloseReason.PaymentExpired }),
      role: Customer,
      text: ['Not paid in time — any payment made after that was released'],
      actions: [],
    },
    {
      name: 'canceled · by Lendly',
      booking: make(BookingStatus.Cancelled, Parcel, {
        closeReason: CloseReason.CancelledByLendly,
      }),
      role: Customer,
      text: ['Canceled by Lendly'],
      actions: [],
    },
    {
      name: 'canceled · handover expired (neutral)',
      booking: make(BookingStatus.Cancelled, Parcel, { closeReason: CloseReason.HandoverExpired }),
      role: Lender,
      text: ["The handover didn't happen in time"],
      actions: [],
    },
  ];

  it.each(cases)('$name', async ({ booking, role, text, actions }) => {
    const { fixture } = await setup(booking, role);
    expect(statusText(fixture)).toBe(text.join(' | '));
    expect(buttonTexts(fixture)).toEqual(actions);
  });

  it('needsAttention: shows the banner and hides every action', async () => {
    const { fixture } = await setup(
      make(BookingStatus.Active, InPerson, { needsAttention: true, problemReported: true }),
      Customer,
    );
    expect(el(fixture).querySelector('.attention')?.textContent?.trim()).toBe(
      'Lendly is looking into this booking',
    );
    expect(statusText(fixture)).toBe(`Due back ${DUE_WHEN}`);
    expect(el(fixture).querySelector('.actions')).toBeNull();
  });

  it('automatic flag (not a reported problem): the customer can still tap "I returned it"', async () => {
    const { fixture } = await setup(
      make(BookingStatus.Active, InPerson, { needsAttention: true, problemReported: false }),
      Customer,
    );
    expect(buttonTexts(fixture)).toEqual(['I returned it']);
  });

  it('reported problem: no actions at all, even for the customer', async () => {
    const { fixture } = await setup(
      make(BookingStatus.Active, InPerson, { needsAttention: true, problemReported: true }),
      Customer,
    );
    expect(el(fixture).querySelector('.actions')).toBeNull();
  });

  it('completed with a failed payout: no banner, the lender line explains it', async () => {
    const { fixture } = await setup(
      make(BookingStatus.Completed, InPerson, { needsAttention: true }),
      Lender,
    );
    expect(el(fixture).querySelector('.attention')).toBeNull();
    expect(statusText(fixture)).toBe('Completed | Payout delayed — Lendly is on it');
  });

  it('no banner without needsAttention', async () => {
    const { fixture } = await setup(make(BookingStatus.Active, InPerson), Customer);
    expect(el(fixture).querySelector('.attention')).toBeNull();
  });

  it('overdue: styles only the due-back line and says "overdue" in text', async () => {
    const { fixture } = await setup(
      make(BookingStatus.Active, Parcel, { overdue: true, packetaReturnBarcode: 'R456' }),
      Customer,
    );
    const lines = Array.from(el(fixture).querySelectorAll('.status'));
    expect(lines.map((p) => p.classList.contains('overdue'))).toEqual([true, false]);
    expect(lines[0].textContent?.trim()).toBe(`Due back ${DUE_WHEN} — overdue`);
  });

  it('not overdue: no overdue style', async () => {
    const { fixture } = await setup(make(BookingStatus.Active, InPerson), Customer);
    expect(el(fixture).querySelector('.overdue')).toBeNull();
  });

  it.each([BookingStatus.Pending, BookingStatus.AwaitingPayment])(
    'customer sees the rental total while %s',
    async (status) => {
      const { fixture } = await setup(
        make(status, InPerson, { rentalDays: 1, rentalFeeCzk: 450 }),
        Customer,
      );
      expect(statusText(fixture)).toContain('1 day · 450 Kč');
    },
  );

  describe('Pay now', () => {
    const awaiting = make(BookingStatus.AwaitingPayment, Parcel);

    it('starts checkout and redirects to the returned URL', async () => {
      const { fixture, bookingService, assign } = await setup(awaiting, Customer, {
        stubDocument: true,
      });
      vi.spyOn(bookingService, 'startCheckout').mockReturnValue(
        of({ checkoutUrl: 'https://checkout.stripe/x' }),
      );

      click(fixture, 'Pay now');

      expect(bookingService.startCheckout).toHaveBeenCalledWith('b1');
      expect(assign).toHaveBeenCalledWith('https://checkout.stripe/x');
    });

    it('disables the buttons while the request is pending', async () => {
      const { fixture, bookingService } = await setup(awaiting, Customer, { stubDocument: true });
      vi.spyOn(bookingService, 'startCheckout').mockReturnValue(NEVER);

      click(fixture, 'Pay now');
      fixture.detectChanges();

      const buttons = Array.from<HTMLButtonElement>(
        el(fixture).querySelectorAll('.actions button'),
      );
      expect(buttons.every((b) => b.disabled)).toBe(true);
    });

    it('409 AlreadyPaid: reloads without an error toast', async () => {
      const { fixture, bookingService, alertSpy, emitSpy, component } = await setup(
        awaiting,
        Customer,
        {
          stubDocument: true,
        },
      );
      vi.spyOn(bookingService, 'startCheckout').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { error: 'This booking is already paid', code: ApiErrorCode.AlreadyPaid },
            }),
        ),
      );

      click(fixture, 'Pay now');

      expect(emitSpy).toHaveBeenCalledWith(null);
      expect(alertSpy).not.toHaveBeenCalled();
      expect(component.submitting()).toBe(false);
    });

    it('other errors: shows the backend message', async () => {
      const { fixture, bookingService, alertSpy, emitSpy } = await setup(awaiting, Customer, {
        stubDocument: true,
      });
      vi.spyOn(bookingService, 'startCheckout').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: {
                error: 'The payment window for this booking has closed',
                code: 'x',
              },
            }),
        ),
      );

      click(fixture, 'Pay now');

      expect(alertSpy).toHaveBeenCalledWith(
        'The payment window for this booking has closed',
        AlertType.Error,
      );
      expect(emitSpy).toHaveBeenCalledWith(null);
    });

    it('other errors: shows the message without reloading', async () => {
      const { fixture, bookingService, emitSpy } = await setup(awaiting, Customer, {
        stubDocument: true,
      });
      vi.spyOn(bookingService, 'startCheckout').mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500, error: {} })),
      );

      click(fixture, 'Pay now');

      expect(emitSpy).not.toHaveBeenCalled();
    });
  });

  describe('booking actions', () => {
    interface ActionCase {
      label: string;
      booking: PublicBooking;
      role: BookingRole;
      spyOn: (s: Booking) => MockInstance<(id: string) => Observable<BookingResponse>>;
      success: string;
    }

    const actionCases: ActionCase[] = [
      {
        label: 'Accept',
        booking: make(BookingStatus.Pending, InPerson),
        role: Lender,
        spyOn: (s) => vi.spyOn(s, 'accept'),
        success: 'Request accepted',
      },
      {
        label: 'Decline',
        booking: make(BookingStatus.Pending, InPerson),
        role: Lender,
        spyOn: (s) => vi.spyOn(s, 'reject'),
        success: 'Request declined',
      },
      {
        label: 'Cancel booking',
        booking: make(BookingStatus.Pending, InPerson),
        role: Customer,
        spyOn: (s) => vi.spyOn(s, 'cancel'),
        success: 'Booking canceled',
      },
      {
        label: "I've picked it up",
        booking: make(BookingStatus.Paid, InPerson),
        role: Customer,
        spyOn: (s) => vi.spyOn(s, 'handover'),
        success: 'Confirmed — waiting for the other party',
      },
      {
        label: 'I handed it over',
        booking: make(BookingStatus.Paid, InPerson),
        role: Lender,
        spyOn: (s) => vi.spyOn(s, 'handover'),
        success: 'Confirmed — waiting for the other party',
      },
      {
        label: 'I returned it',
        booking: make(BookingStatus.Active, InPerson),
        role: Customer,
        spyOn: (s) => vi.spyOn(s, 'returned'),
        success: 'Marked as returned',
      },
      {
        label: 'I got it back',
        booking: make(BookingStatus.Returning, InPerson),
        role: Lender,
        spyOn: (s) => vi.spyOn(s, 'receivedBack'),
        success: 'Rental completed',
      },
    ];

    it.each(actionCases)(
      '$label calls its service method and shows "$success"',
      async ({ label, booking, role, spyOn, success }) => {
        const { fixture, bookingService, alertSpy, emitSpy } = await setup(booking, role);
        vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
        const spy = spyOn(bookingService).mockReturnValue(of({ booking }));

        click(fixture, label);

        expect(spy).toHaveBeenCalledWith('b1');
        expect(alertSpy).toHaveBeenCalledWith(success, AlertType.Success);
        expect(emitSpy).toHaveBeenCalledWith(booking);
      },
    );

    it('a handover tap that completes the handover says "Rental started"', async () => {
      const { fixture, bookingService, alertSpy, emitSpy } = await setup(
        make(BookingStatus.Paid, InPerson, {
          handoverPendingBy: Customer,
          handoverPendingUntil: PENDING_UNTIL,
        }),
        Lender,
      );
      const active = make(BookingStatus.Active, InPerson);
      vi.spyOn(bookingService, 'handover').mockReturnValue(of({ booking: active }));

      click(fixture, 'I handed it over');

      expect(alertSpy).toHaveBeenCalledWith('Rental started', AlertType.Success);
      expect(emitSpy).toHaveBeenCalledWith(active);
    });

    it('Refresh asks the page to reload without calling the API', async () => {
      const { fixture, bookingService, emitSpy } = await setup(
        make(BookingStatus.Paid, InPerson, {
          handoverPendingBy: Lender,
          handoverPendingUntil: PENDING_UNTIL,
        }),
        Lender,
      );
      const handover = vi.spyOn(bookingService, 'handover');

      click(fixture, 'Refresh');

      expect(handover).not.toHaveBeenCalled();
      expect(emitSpy).toHaveBeenCalledWith(fixture.componentInstance.booking());
    });

    it('Accept asks for confirmation, mentioning that other requests are declined', async () => {
      const { fixture, bookingService } = await setup(
        make(BookingStatus.Pending, InPerson),
        Lender,
      );
      const confirmSpy = vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(false));
      const acceptSpy = vi.spyOn(bookingService, 'accept');

      click(fixture, 'Accept');

      expect(confirmSpy.mock.calls[0][0].message).toContain('declines other requests');
      expect(confirmSpy.mock.calls[0][0].destructive).toBeFalsy();
      expect(acceptSpy).not.toHaveBeenCalled();
    });

    it('I got it back asks for confirmation before completing the rental', async () => {
      const { fixture, bookingService } = await setup(
        make(BookingStatus.Returning, InPerson),
        Lender,
      );
      const confirmSpy = vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValueOnce(of(false));
      const receivedBackSpy = vi.spyOn(bookingService, 'receivedBack');

      click(fixture, 'I got it back');

      expect(confirmSpy.mock.lastCall?.[0].message).toContain('completes the rental');
      expect(receivedBackSpy).not.toHaveBeenCalled();
    });

    it('a failed action surfaces the backend message and still reloads', async () => {
      const { fixture, bookingService, alertSpy, emitSpy } = await setup(
        make(BookingStatus.Returning, InPerson),
        Lender,
      );
      vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
      vi.spyOn(bookingService, 'receivedBack').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { error: "This booking can't be confirmed right now" },
            }),
        ),
      );

      click(fixture, 'I got it back');

      expect(alertSpy).toHaveBeenCalledWith(
        "This booking can't be confirmed right now",
        AlertType.Error,
      );
      expect(emitSpy).toHaveBeenCalledWith(null);
    });

    it('a failed action without a backend message falls back to generic copy', async () => {
      const { fixture, bookingService, alertSpy } = await setup(
        make(BookingStatus.Paid, InPerson),
        Lender,
      );
      vi.spyOn(bookingService, 'handover').mockReturnValue(throwError(() => new Error('network')));

      click(fixture, 'I handed it over');

      expect(alertSpy).toHaveBeenCalledWith(
        'Could not confirm. Please try again.',
        AlertType.Error,
      );
    });
  });

  describe('Report a problem', () => {
    const active = make(BookingStatus.Active, InPerson);

    function textarea(fixture: { nativeElement: HTMLElement }): HTMLTextAreaElement {
      return el(fixture).querySelector('.report-box textarea') as HTMLTextAreaElement;
    }

    it('opens a message box instead of the action buttons', async () => {
      const { fixture } = await setup(active, Customer);
      click(fixture, 'Report a problem');
      fixture.detectChanges();
      expect(textarea(fixture)).not.toBeNull();
      expect(textarea(fixture).maxLength).toBe(500);
      expect(el(fixture).querySelector('.actions')).toBeNull();
    });

    it('sends the trimmed message, toasts, and emits the updated booking', async () => {
      const { fixture, bookingService, alertSpy, emitSpy } = await setup(active, Customer);
      const flagged = { ...active, needsAttention: true };
      const spy = vi
        .spyOn(bookingService, 'reportProblem')
        .mockReturnValue(of({ booking: flagged }));
      click(fixture, 'Report a problem');
      fixture.detectChanges();
      textarea(fixture).value = '  Never got it  ';
      textarea(fixture).dispatchEvent(new Event('input'));
      (el(fixture).querySelector('.report-actions button') as HTMLButtonElement).click();

      expect(spy).toHaveBeenCalledWith('b1', 'Never got it');
      expect(alertSpy).toHaveBeenCalledWith(
        'Reported — Lendly will look into it',
        AlertType.Success,
      );
      expect(emitSpy).toHaveBeenCalledWith(flagged);
    });

    it('sends no message when the box is left blank', async () => {
      const { fixture, bookingService } = await setup(active, Lender);
      const spy = vi
        .spyOn(bookingService, 'reportProblem')
        .mockReturnValue(of({ booking: active }));
      click(fixture, 'Report a problem');
      fixture.detectChanges();
      (el(fixture).querySelector('.report-actions button') as HTMLButtonElement).click();
      expect(spy).toHaveBeenCalledWith('b1', undefined);
    });

    it('Back closes the box without sending', async () => {
      const { fixture, bookingService } = await setup(active, Customer);
      const spy = vi.spyOn(bookingService, 'reportProblem');
      click(fixture, 'Report a problem');
      fixture.detectChanges();
      const back = Array.from<HTMLButtonElement>(
        el(fixture).querySelectorAll('.report-actions button'),
      ).find((b) => b.textContent?.trim() === 'Back')!;
      back.click();
      fixture.detectChanges();
      expect(textarea(fixture)).toBeNull();
      expect(spy).not.toHaveBeenCalled();
    });

    it('focuses the message box on open and the Report button after Back', async () => {
      const { fixture } = await setup(active, Customer);
      document.body.appendChild(el(fixture));
      click(fixture, 'Report a problem');
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.activeElement).toBe(textarea(fixture));

      const back = Array.from<HTMLButtonElement>(
        el(fixture).querySelectorAll('.report-actions button'),
      ).find((b) => b.textContent?.trim() === 'Back')!;
      back.click();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.activeElement?.textContent?.trim()).toBe('Report a problem');
      el(fixture).remove();
    });

    it('an error surfaces the backend message and emits null', async () => {
      const { fixture, bookingService, alertSpy, emitSpy } = await setup(active, Customer);
      vi.spyOn(bookingService, 'reportProblem').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { error: "This booking can't be reported right now" },
            }),
        ),
      );
      click(fixture, 'Report a problem');
      fixture.detectChanges();
      (el(fixture).querySelector('.report-actions button') as HTMLButtonElement).click();
      expect(alertSpy).toHaveBeenCalledWith(
        "This booking can't be reported right now",
        AlertType.Error,
      );
      expect(emitSpy).toHaveBeenCalledWith(null);
    });
  });

  describe('Download label', () => {
    it('downloads the drop-off label for the lender', async () => {
      const booking = make(BookingStatus.Paid, Parcel, { canDownloadDropoffLabel: true });
      const { fixture, bookingService, component } = await setup(booking, Lender);
      const blob = new Blob(['%PDF'], { type: 'application/pdf' });
      vi.spyOn(bookingService, 'downloadPacketLabel').mockReturnValue(of(blob));
      const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
      const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      click(fixture, 'Download label');

      expect(bookingService.downloadPacketLabel).toHaveBeenCalledWith('b1', PacketLeg.Dropoff);
      expect(createObjectURLSpy).toHaveBeenCalledWith(blob);
      expect(clickSpy).toHaveBeenCalled();
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');
      expect(component.downloading()).toBe(false);
    });

    it('downloads the return label for the customer', async () => {
      const booking = make(BookingStatus.Active, Parcel, { canDownloadReturnLabel: true });
      const { fixture, bookingService } = await setup(booking, Customer);
      vi.spyOn(bookingService, 'downloadPacketLabel').mockReturnValue(NEVER);

      click(fixture, 'Download label');

      expect(bookingService.downloadPacketLabel).toHaveBeenCalledWith('b1', PacketLeg.Return);
    });

    it('has its own loading state: only the label button is disabled while it downloads', async () => {
      const booking = make(BookingStatus.Paid, Parcel, { canDownloadDropoffLabel: true });
      const { fixture, bookingService } = await setup(booking, Lender);
      vi.spyOn(bookingService, 'downloadPacketLabel').mockReturnValue(NEVER);

      click(fixture, 'Download label');
      fixture.detectChanges();

      const buttons = Array.from<HTMLButtonElement>(
        el(fixture).querySelectorAll('.actions button'),
      );
      const label = buttons.find((b) => b.textContent?.trim() === 'Downloading…')!;
      const cancel = buttons.find((b) => b.textContent?.trim() === 'Cancel booking')!;
      expect(label.disabled).toBe(true);
      expect(cancel.disabled).toBe(false);
    });

    it("surfaces the backend's message from a JSON error blob", async () => {
      const booking = make(BookingStatus.Paid, Parcel, { canDownloadDropoffLabel: true });
      const { fixture, bookingService, alertSpy } = await setup(booking, Lender);
      const errorBlob = new Blob([JSON.stringify({ error: 'No packet for this leg yet' })], {
        type: 'application/json',
      });
      vi.spyOn(bookingService, 'downloadPacketLabel').mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 404, error: errorBlob })),
      );

      click(fixture, 'Download label');

      await vi.waitFor(() =>
        expect(alertSpy).toHaveBeenCalledWith('No packet for this leg yet', AlertType.Error),
      );
    });

    it('409 on download: reloads the card', async () => {
      const booking = make(BookingStatus.Paid, Parcel, { canDownloadDropoffLabel: true });
      const { fixture, bookingService, alertSpy, emitSpy } = await setup(booking, Lender);
      const errorBlob = new Blob([JSON.stringify({ error: 'shipment is no longer active' })], {
        type: 'application/json',
      });
      vi.spyOn(bookingService, 'downloadPacketLabel').mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 409, error: errorBlob })),
      );

      click(fixture, 'Download label');

      await vi.waitFor(() =>
        expect(alertSpy).toHaveBeenCalledWith('shipment is no longer active', AlertType.Error),
      );
      expect(emitSpy).toHaveBeenCalledWith(null);
    });

    it('falls back to generic copy for an unparseable error blob', async () => {
      const booking = make(BookingStatus.Paid, Parcel, { canDownloadDropoffLabel: true });
      const { fixture, bookingService, alertSpy } = await setup(booking, Lender);
      vi.spyOn(bookingService, 'downloadPacketLabel').mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500, error: new Blob(['not json']) })),
      );

      click(fixture, 'Download label');

      await vi.waitFor(() =>
        expect(alertSpy).toHaveBeenCalledWith(
          'Could not download the label. Please try again.',
          AlertType.Error,
        ),
      );
    });
  });

  describe('Reviews', () => {
    const review = { rating: 4, comment: 'Worked great', createdAt: '2026-10-09T10:00:00Z' };
    const reviewText = (fixture: { nativeElement: HTMLElement }) => {
      const box = el(fixture).querySelector('.review');
      if (!box) return null;
      return Array.from(box.querySelectorAll('p')).map((p) => p.textContent?.trim());
    };
    const reviewStars = (fixture: { nativeElement: HTMLElement }) =>
      el(fixture).querySelector('.review [role="img"]')?.getAttribute('aria-label') ?? null;
    const stubDialog = (result: PublicBooking | null | undefined) =>
      vi
        .spyOn(TestBed.inject(MatDialog), 'open')
        .mockReturnValue({ afterClosed: () => of(result) } as MatDialogRef<unknown>);

    it('canReview: the customer gets "Rate this rental", which opens the dialog for this booking', async () => {
      const { fixture } = await setup(
        make(BookingStatus.Completed, InPerson, { canReview: true }),
        Customer,
      );
      const open = stubDialog(undefined);
      expect(buttonTexts(fixture)).toEqual(['Rate this rental']);

      click(fixture, 'Rate this rental');

      expect(open).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ data: { bookingId: 'b1', itemTitle: 'Drill' } }),
      );
    });

    it('a sent review toasts and emits the updated booking; Cancel does nothing', async () => {
      const { fixture, alertSpy, emitSpy } = await setup(
        make(BookingStatus.Completed, InPerson, { canReview: true }),
        Customer,
      );
      stubDialog(undefined);
      click(fixture, 'Rate this rental');
      expect(emitSpy).not.toHaveBeenCalled();

      const reviewed = make(BookingStatus.Completed, InPerson, { review, canReview: false });
      stubDialog(reviewed);
      click(fixture, 'Rate this rental');
      expect(alertSpy).toHaveBeenCalledWith('Thanks for your review', AlertType.Success);
      expect(emitSpy).toHaveBeenCalledWith(reviewed);
    });

    it('a dialog closed with null (after a 409) reloads the card without a success toast', async () => {
      const { fixture, alertSpy, emitSpy } = await setup(
        make(BookingStatus.Completed, InPerson, { canReview: true }),
        Customer,
      );
      stubDialog(null);
      click(fixture, 'Rate this rental');
      expect(emitSpy).toHaveBeenCalledWith(null);
      expect(alertSpy).not.toHaveBeenCalled();
    });

    it('no "Rate this rental" button when canReview is false', async () => {
      const { fixture } = await setup(make(BookingStatus.Completed, InPerson), Customer);
      expect(buttonTexts(fixture)).toEqual([]);
      expect(reviewText(fixture)).toBeNull();
    });

    it('a flag does not hide "Rate this rental"', async () => {
      const { fixture } = await setup(
        make(BookingStatus.Completed, InPerson, {
          canReview: true,
          needsAttention: true,
          problemReported: true,
        }),
        Customer,
      );
      expect(buttonTexts(fixture)).toEqual(['Rate this rental']);
    });

    it('the customer sees "Your review" with the stars and the comment', async () => {
      const { fixture } = await setup(
        make(BookingStatus.Completed, InPerson, { review }),
        Customer,
      );
      expect(reviewText(fixture)).toEqual(['Your review', 'Worked great']);
      expect(reviewStars(fixture)).toBe('4 out of 5 stars');
      expect(buttonTexts(fixture)).toEqual([]);
    });

    it('the lender sees "Customer\'s review", read-only', async () => {
      const { fixture } = await setup(
        make(BookingStatus.Completed, InPerson, { review: { ...review, comment: null } }),
        Lender,
      );
      expect(reviewText(fixture)).toEqual(["Customer's review"]);
      expect(reviewStars(fixture)).toBe('4 out of 5 stars');
      expect(el(fixture).querySelector('.review [role="radio"]')).toBeNull();
      expect(buttonTexts(fixture)).not.toContain('Rate this rental');
    });
  });

  it('shows the counterparty contact when the backend reveals it', async () => {
    const booking = make(BookingStatus.Paid, InPerson, {
      counterparty: {
        id: 'u1',
        name: 'Anna',
        email: 'anna@example.com',
        phoneNumber: '+420123456789',
      },
    });
    const { fixture } = await setup(booking, Customer);
    const contact = el(fixture).querySelector('.contact');
    expect(contact?.querySelector('a[href="tel:+420123456789"]')).not.toBeNull();
    expect(contact?.querySelector('a[href="mailto:anna@example.com"]')).not.toBeNull();
    expect(contact?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Contact: +420123456789 · anna@example.com',
    );
  });

  describe('pickup details', () => {
    const pickupText = (fixture: { nativeElement: HTMLElement }): string | null =>
      el(fixture).querySelector('.pickup-day')?.textContent?.trim() ?? null;
    const addressText = (fixture: { nativeElement: HTMLElement }): string | null =>
      el(fixture).querySelector('.pickup-address')?.textContent?.trim() ?? null;

    it.each(
      [BookingStatus.Pending, BookingStatus.AwaitingPayment, BookingStatus.Paid].flatMap((status) =>
        [Customer, Lender].map((role) => ({ status, role })),
      ),
    )('in person, $status · $role: shows the preferred pickup day', async ({ status, role }) => {
      const { fixture } = await setup(
        make(status, InPerson, { preferredPickupDate: '2026-11-05' }),
        role,
      );
      expect(pickupText(fixture)).toBe('Preferred pickup 5 Nov 2026');
    });

    it('a null date (or an old booking) reads "Pickup day: to be agreed"', async () => {
      const { fixture } = await setup(make(BookingStatus.Pending, InPerson), Lender);
      expect(pickupText(fixture)).toBe('Pickup day: to be agreed');
    });

    it.each([
      BookingStatus.HandedOver,
      BookingStatus.Active,
      BookingStatus.Returning,
      BookingStatus.Completed,
    ])('no pickup day line from %s on', async (status) => {
      const { fixture } = await setup(
        make(status, InPerson, { preferredPickupDate: '2026-11-05' }),
        Customer,
      );
      expect(pickupText(fixture)).toBeNull();
    });

    it('no pickup day line for a parcel booking', async () => {
      const { fixture } = await setup(make(BookingStatus.Pending, Parcel), Customer);
      expect(pickupText(fixture)).toBeNull();
    });

    it('shows the pickup address when the backend sends it', async () => {
      const { fixture } = await setup(
        make(BookingStatus.Paid, InPerson, { pickupAddress: 'Kounicova 10, Brno' }),
        Customer,
      );
      expect(addressText(fixture)).toBe('Pickup: Kounicova 10, Brno');
    });

    it('no address line when it is null', async () => {
      const { fixture } = await setup(make(BookingStatus.Paid, InPerson), Customer);
      expect(addressText(fixture)).toBeNull();
    });
  });

  describe('Simulate parcel step', () => {
    const cases: [ParcelSimulationStep, BookingStatus, BookingRole, string][] = [
      [
        ParcelSimulationStep.DropoffDropped,
        BookingStatus.Paid,
        Lender,
        'Simulate: I dropped it in a Z-BOX',
      ],
      [
        ParcelSimulationStep.DropoffCollected,
        BookingStatus.HandedOver,
        Customer,
        'Simulate: I collected it from the Z-BOX',
      ],
      [
        ParcelSimulationStep.ReturnDropped,
        BookingStatus.Active,
        Customer,
        'Simulate: I dropped the return in a Z-BOX',
      ],
      [
        ParcelSimulationStep.ReturnArrived,
        BookingStatus.Returning,
        Lender,
        'Simulate: the return arrived in my Z-BOX',
      ],
    ];

    it.each(cases)(
      'shows the %s button and calls simulateParcel',
      async (step, status, role, label) => {
        const booking = make(status, Parcel, { parcelSimulation: step });
        const { fixture, bookingService, alertSpy, emitSpy } = await setup(booking, role);
        const spy = vi.spyOn(bookingService, 'simulateParcel').mockReturnValue(of({ step }));

        expect(buttonTexts(fixture)).toContain(label);
        click(fixture, label);

        expect(spy).toHaveBeenCalledWith('b1');
        expect(alertSpy).toHaveBeenCalledWith(
          'Simulated. The booking updates within a minute.',
          AlertType.Info,
        );
        expect(emitSpy).toHaveBeenCalledWith(null);
      },
    );

    it('shows no simulate button when parcelSimulation is null', async () => {
      const { fixture } = await setup(make(BookingStatus.Paid, Parcel), Lender);
      expect(buttonTexts(fixture).some((t) => t.startsWith('Simulate:'))).toBe(false);
    });

    it('409 shows the already-simulated toast and reloads', async () => {
      const step = ParcelSimulationStep.DropoffDropped;
      const { fixture, bookingService, alertSpy, emitSpy } = await setup(
        make(BookingStatus.Paid, Parcel, { parcelSimulation: step }),
        Lender,
      );
      vi.spyOn(bookingService, 'simulateParcel').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { error: 'x', code: 'already_simulated' },
            }),
        ),
      );

      click(fixture, 'Simulate: I dropped it in a Z-BOX');

      expect(alertSpy).toHaveBeenCalledWith(
        'Already simulated. The booking updates within a minute.',
        AlertType.Info,
      );
      expect(emitSpy).toHaveBeenCalledWith(null);
    });

    it('other errors show an error toast', async () => {
      const step = ParcelSimulationStep.DropoffDropped;
      const { fixture, bookingService, alertSpy } = await setup(
        make(BookingStatus.Paid, Parcel, { parcelSimulation: step }),
        Lender,
      );
      vi.spyOn(bookingService, 'simulateParcel').mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );

      click(fixture, 'Simulate: I dropped it in a Z-BOX');

      expect(alertSpy).toHaveBeenCalledWith(
        'Could not simulate this step. Please try again.',
        AlertType.Error,
      );
    });
  });
});
