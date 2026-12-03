import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { MatButtonModule, type MatButtonAppearance } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import type { Observable } from 'rxjs';
import { Booking } from '../../../core/services/booking';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import { BookingRole } from '../../../core/enums/booking-role.enum';
import { BookingStatus } from '../../../core/enums/booking-status.enum';
import { CloseReason } from '../../../core/enums/close-reason.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { ParcelSimulationStep } from '../../../core/enums/parcel-simulation-step.enum';
import { PacketLeg } from '../../../core/enums/packet-leg.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { formatCalendarDate, formatDateTime, formatTime } from '../../../core/utils/date-format';
import type { BookingResponse, PublicBooking } from '../../../core/interfaces/booking.interface';
import { CardAction } from './card-action.enum';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import type { ConfirmDialogData } from '../../../core/interfaces/confirm-dialog.interface';
import type { ReviewDialogData } from '../../../core/interfaces/review-dialog.interface';
import { ReviewDialog } from '../../../shared/review-dialog/review-dialog';
import { DIALOG_SIZE } from '../../../shared/dialog-size';
import { StarRating } from '../../../shared/star-rating/star-rating';

const PAY_GENERIC_ERROR = 'Could not start the payment. Please try again.';
const DOWNLOAD_LABEL_GENERIC_ERROR = 'Could not download the label. Please try again.';
const SIMULATE_DONE_MESSAGE = 'Simulated. The booking updates within a minute.';
const SIMULATE_ALREADY_MESSAGE = 'Already simulated. The booking updates within a minute.';
const SIMULATE_FAILED_MESSAGE = 'Could not simulate this step. Please try again.';
const REPORT_SENT_MESSAGE = 'Reported — Lendly will look into it';
const REPORT_FAILED_MESSAGE = 'Could not send the report. Please try again.';
// Mirrors the backend's MAX_PROBLEM_MESSAGE_LENGTH (src/bookings/statuses.ts).
const MAX_REPORT_MESSAGE_LENGTH = 500;
const NEEDS_ATTENTION_MESSAGE = 'Lendly is looking into this booking';
const REVIEW_SENT_MESSAGE = 'Thanks for your review';

// The label request is a blob, so an error body arrives as a Blob to parse ourselves.
async function extractDownloadErrorMessage(error: unknown): Promise<string> {
  if (error instanceof Blob) {
    try {
      const parsed = JSON.parse(await error.text()) as { error?: string };
      return parsed.error ?? DOWNLOAD_LABEL_GENERIC_ERROR;
    } catch {
      return DOWNLOAD_LABEL_GENERIC_ERROR;
    }
  }
  const message = (error as { error?: string } | null | undefined)?.error;
  return message ?? DOWNLOAD_LABEL_GENERIC_ERROR;
}

/** A booking-changing request: one service call, one success toast, an optional confirm first. */
interface Mutation {
  call: (service: Booking, id: string) => Observable<BookingResponse>;
  success: string | ((booking: PublicBooking) => string);
  failure: string;
  confirm?: ConfirmDialogData;
}

interface ActionSpec {
  label: string;
  appearance: MatButtonAppearance;
  // Absent for actions that aren't a plain booking mutation; BookingCard.act handles those.
  mutation?: Mutation;
}

// A handover tap either completes the handover or is the pending first tap.
const handoverSuccess = (b: PublicBooking): string =>
  b.status === BookingStatus.Active ? 'Rental started' : 'Confirmed — waiting for the other party';

const ACTIONS: Record<CardAction, ActionSpec> = {
  [CardAction.Pay]: { label: 'Pay now', appearance: 'filled' },
  [CardAction.Accept]: {
    label: 'Accept',
    appearance: 'filled',
    mutation: {
      call: (s, id) => s.accept(id),
      success: 'Request accepted',
      failure: 'Could not accept this booking. Please try again.',
      confirm: {
        title: 'Accept request?',
        message: 'Accept this request? This declines other requests for this item.',
        confirmLabel: 'Accept',
      },
    },
  },
  [CardAction.Reject]: {
    label: 'Decline',
    appearance: 'outlined',
    mutation: {
      call: (s, id) => s.reject(id),
      success: 'Request declined',
      failure: 'Could not decline this request. Please try again.',
      confirm: {
        title: 'Decline request?',
        message: 'Decline this request? This cannot be undone.',
        confirmLabel: 'Decline',
        destructive: true,
      },
    },
  },
  [CardAction.Cancel]: {
    label: 'Cancel booking',
    appearance: 'outlined',
    mutation: {
      call: (s, id) => s.cancel(id),
      success: 'Booking canceled',
      failure: 'Could not cancel this booking. Please try again.',
      confirm: {
        title: 'Cancel booking?',
        message: 'Cancel this booking? This cannot be undone.',
        confirmLabel: 'Cancel booking',
        cancelLabel: 'Keep booking',
        destructive: true,
      },
    },
  },
  [CardAction.PickedUp]: {
    label: "I've picked it up",
    appearance: 'filled',
    mutation: {
      call: (s, id) => s.handover(id),
      success: handoverSuccess,
      failure: 'Could not confirm. Please try again.',
    },
  },
  [CardAction.HandedOver]: {
    label: 'I handed it over',
    appearance: 'filled',
    mutation: {
      call: (s, id) => s.handover(id),
      success: handoverSuccess,
      failure: 'Could not confirm. Please try again.',
    },
  },
  [CardAction.Returned]: {
    label: 'I returned it',
    appearance: 'filled',
    mutation: {
      call: (s, id) => s.returned(id),
      success: 'Marked as returned',
      failure: 'Could not confirm. Please try again.',
    },
  },
  [CardAction.ReceivedBack]: {
    label: 'I got it back',
    appearance: 'filled',
    mutation: {
      call: (s, id) => s.receivedBack(id),
      success: 'Rental completed',
      failure: 'Could not confirm. Please try again.',
      confirm: {
        title: 'Got the item back?',
        message: 'Confirm you have the item back? This completes the rental and sends your payout.',
        confirmLabel: 'I got it back',
      },
    },
  },
  [CardAction.DownloadDropoffLabel]: { label: 'Download label', appearance: 'outlined' },
  [CardAction.DownloadReturnLabel]: { label: 'Download label', appearance: 'outlined' },
  [CardAction.SimulateParcel]: { label: 'Simulate', appearance: 'outlined' },
  [CardAction.ReportProblem]: { label: 'Report a problem', appearance: 'text' },
  [CardAction.Refresh]: { label: 'Refresh', appearance: 'outlined' },
  [CardAction.Review]: { label: 'Rate this rental', appearance: 'filled' },
};

// The mock Z-BOX button wording, one per step.
const SIMULATE_LABEL: Record<ParcelSimulationStep, string> = {
  [ParcelSimulationStep.DropoffDropped]: 'Simulate: I dropped it in a Z-BOX',
  [ParcelSimulationStep.DropoffCollected]: 'Simulate: I collected it from the Z-BOX',
  [ParcelSimulationStep.ReturnDropped]: 'Simulate: I dropped the return in a Z-BOX',
  [ParcelSimulationStep.ReturnArrived]: 'Simulate: the return arrived in my Z-BOX',
};

// Shown on rejected/canceled bookings so a closed booking says why, not just that it's over.
const CLOSE_REASON_TEXT: Record<CloseReason, string> = {
  [CloseReason.Declined]: 'The lender declined this request',
  [CloseReason.DecisionExpired]: "The lender didn't respond in time",
  [CloseReason.OtherRequestAccepted]: 'The lender accepted another request',
  [CloseReason.ItemWithdrawn]: 'The lender withdrew this listing',
  [CloseReason.PaymentExpired]: 'Not paid in time',
  [CloseReason.HandoverExpired]: "The handover didn't happen in time",
  [CloseReason.PacketCancelledExternally]: 'The shipment was canceled',
  [CloseReason.CancelledByCustomer]: 'Canceled by the customer',
  [CloseReason.CancelledByLender]: 'Canceled by the lender',
  [CloseReason.CancelledByLendly]: 'Canceled by Lendly',
};

// The same reasons, worded for the party who caused them.
const OWN_CLOSE_REASON_TEXT: Record<BookingRole, Partial<Record<CloseReason, string>>> = {
  [BookingRole.Lender]: {
    [CloseReason.Declined]: 'You declined this request',
    [CloseReason.DecisionExpired]: "You didn't respond in time",
    [CloseReason.OtherRequestAccepted]: 'You accepted another request',
    [CloseReason.ItemWithdrawn]: 'You withdrew this listing',
    [CloseReason.CancelledByLender]: 'You canceled this booking',
  },
  [BookingRole.Customer]: {
    [CloseReason.CancelledByCustomer]: 'You canceled this booking',
    [CloseReason.PaymentExpired]: 'Not paid in time — any payment made after that was released',
  },
};

interface CardView {
  // The due-back line; when overdue it gets " — overdue", so the state isn't shown by color alone.
  due: string | null;
  lines: string[];
  actions: CardAction[];
}

type ViewFn = (b: PublicBooking) => CardView;

const PICKUP_DAY_STATUSES: ReadonlySet<BookingStatus> = new Set([
  BookingStatus.Pending,
  BookingStatus.AwaitingPayment,
  BookingStatus.Paid,
]);

const at = (iso: string | null): string => (iso ? formatDateTime(iso) : '—');
const days = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`;
const total = (b: PublicBooking): string => `${days(b.rentalDays)} · ${b.rentalFeeCzk} Kč`;
const isDownload = (a: CardAction): boolean =>
  a === CardAction.DownloadDropoffLabel || a === CardAction.DownloadReturnLabel;
const isParcel = (b: PublicBooking): boolean =>
  b.item.handoverMethod === ItemHandoverMethod.BoxFitting;
const view = (
  lines: (string | null)[],
  actions: (CardAction | null)[] = [],
  due: string | null = null,
): CardView => ({
  due,
  lines: lines.filter((line): line is string => line !== null),
  actions: actions.filter((action): action is CardAction => action !== null),
});
// Picks the parcel or in-person variant of a table cell.
const byMethod =
  (parcel: ViewFn, inPerson: ViewFn): ViewFn =>
  (b) =>
    (isParcel(b) ? parcel : inPerson)(b);

const closedView =
  (me: BookingRole, fallback: string): ViewFn =>
  (b) =>
    view([
      b.closeReason
        ? (OWN_CLOSE_REASON_TEXT[me][b.closeReason] ?? CLOSE_REASON_TEXT[b.closeReason])
        : fallback,
    ]);

const otherParty = (me: BookingRole): string => (me === BookingRole.Lender ? 'customer' : 'lender');

// In person: my pending tap waits (and refreshes); the other party's pending tap is confirmed.
const inPersonPaid =
  (me: BookingRole, myTap: CardAction, extra: ViewFn = () => view([])): ViewFn =>
  (b) => {
    const meet = `Meet by ${at(b.deadline)}`;
    const reserved = extra(b).lines;
    if (b.handoverPendingBy === me && b.handoverPendingUntil) {
      return view(
        [
          ...reserved,
          meet,
          `Waiting for the ${otherParty(me)} to confirm — until ${formatTime(b.handoverPendingUntil)}`,
        ],
        [CardAction.Refresh, CardAction.Cancel],
      );
    }
    if (b.handoverPendingBy !== null && b.handoverPendingUntil) {
      return view(
        [
          ...reserved,
          meet,
          `The ${otherParty(me)} confirmed the handover — confirm until ${formatTime(b.handoverPendingUntil)}`,
        ],
        [myTap, CardAction.Cancel],
      );
    }
    return view([...reserved, meet], [myTap, CardAction.Cancel]);
  };

// The whole card as one table: state × role (× handover method) → status lines and buttons.
const CARD_VIEWS: Record<BookingStatus, Record<BookingRole, ViewFn>> = {
  [BookingStatus.Pending]: {
    [BookingRole.Customer]: (b) =>
      view([total(b), `Waiting for the lender — until ${at(b.deadline)}`], [CardAction.Cancel]),
    [BookingRole.Lender]: (b) =>
      view(
        [`${days(b.rentalDays)} · payout ${b.lenderPayoutCzk} Kč · respond by ${at(b.deadline)}`],
        [CardAction.Accept, CardAction.Reject],
      ),
  },
  [BookingStatus.AwaitingPayment]: {
    [BookingRole.Customer]: (b) =>
      view([total(b), `Accepted — pay by ${at(b.deadline)}`], [CardAction.Pay, CardAction.Cancel]),
    [BookingRole.Lender]: (b) =>
      view([`Waiting for payment until ${at(b.deadline)}`], [CardAction.Cancel]),
  },
  [BookingStatus.Paid]: {
    [BookingRole.Customer]: byMethod(
      (b) =>
        view(
          [
            `Paid — ${b.rentalFeeCzk} Kč reserved. Ships to ${b.packetaCustomerPickupPointName ?? 'your Z-BOX'} by ${at(b.deadline)}`,
          ],
          [CardAction.Cancel],
        ),
      inPersonPaid(BookingRole.Customer, CardAction.PickedUp, (b) =>
        view([`${b.rentalFeeCzk} Kč reserved — charged when you both confirm the handover`]),
      ),
    ),
    [BookingRole.Lender]: byMethod(
      (b) =>
        view(
          [
            b.packetaDropoffBarcode ? `Packet code: ${b.packetaDropoffBarcode}` : null,
            `Drop it into any Z-BOX by ${at(b.deadline)}`,
          ],
          [b.canDownloadDropoffLabel ? CardAction.DownloadDropoffLabel : null, CardAction.Cancel],
        ),
      inPersonPaid(BookingRole.Lender, CardAction.HandedOver),
    ),
  },
  [BookingStatus.HandedOver]: {
    [BookingRole.Customer]: (b) =>
      view(
        [
          `On its way to ${b.packetaCustomerPickupPointName ?? 'your Z-BOX'} — your ${days(b.rentalDays)} start when you collect it`,
        ],
        [CardAction.ReportProblem],
      ),
    [BookingRole.Lender]: (b) =>
      view(
        [`Shipped — ${b.rentalFeeCzk} Kč rental`, 'On its way to the customer'],
        [CardAction.ReportProblem],
      ),
  },
  [BookingStatus.Active]: {
    [BookingRole.Customer]: byMethod(
      (b) =>
        view(
          [b.packetaReturnBarcode ? `Return code: ${b.packetaReturnBarcode}` : null],
          [
            b.canDownloadReturnLabel ? CardAction.DownloadReturnLabel : null,
            CardAction.ReportProblem,
          ],
          `Due back ${at(b.dueAt)}`,
        ),
      (b) => view([], [CardAction.Returned, CardAction.ReportProblem], `Due back ${at(b.dueAt)}`),
    ),
    [BookingRole.Lender]: byMethod(
      (b) => view([], [CardAction.ReportProblem], `Rented out — due back ${at(b.dueAt)}`),
      (b) =>
        view(
          [],
          [CardAction.ReceivedBack, CardAction.ReportProblem],
          `Rented out — due back ${at(b.dueAt)}`,
        ),
    ),
  },
  [BookingStatus.Returning]: {
    [BookingRole.Customer]: byMethod(
      () => view(['On its way back'], [CardAction.ReportProblem]),
      () => view(['Returned — waiting for the lender'], [CardAction.ReportProblem]),
    ),
    [BookingRole.Lender]: byMethod(
      () => view(['On its way back'], [CardAction.ReportProblem]),
      () =>
        view(
          ['The customer marked it returned'],
          [CardAction.ReceivedBack, CardAction.ReportProblem],
        ),
    ),
  },
  [BookingStatus.Completed]: {
    [BookingRole.Customer]: (b) => view(['Completed'], [b.canReview ? CardAction.Review : null]),
    // A completed booking that's flagged means the payout failed and waits for the admin.
    [BookingRole.Lender]: (b) =>
      view([
        'Completed',
        b.needsAttention
          ? 'Payout delayed — Lendly is on it'
          : `Payout ${b.lenderPayoutCzk} Kč on its way`,
      ]),
  },
  [BookingStatus.Rejected]: {
    [BookingRole.Customer]: closedView(BookingRole.Customer, 'Declined'),
    [BookingRole.Lender]: closedView(BookingRole.Lender, 'Declined'),
  },
  [BookingStatus.Cancelled]: {
    [BookingRole.Customer]: closedView(BookingRole.Customer, 'Canceled'),
    [BookingRole.Lender]: closedView(BookingRole.Lender, 'Canceled'),
  },
};

@Component({
  selector: 'app-booking-card',
  imports: [MatButtonModule, MatCardModule, StarRating],
  templateUrl: './booking-card.html',
  styleUrl: './booking-card.scss',
})
export class BookingCard {
  private bookingService = inject(Booking);
  private alert = inject(Alert);
  private confirmDialog = inject(Confirm);
  private dialog = inject(MatDialog);
  private document = inject(DOCUMENT);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);

  protected readonly BookingRole = BookingRole;
  protected readonly ACTIONS = ACTIONS;
  protected readonly needsAttentionMessage = NEEDS_ATTENTION_MESSAGE;

  booking = input.required<PublicBooking>();
  role = input.required<BookingRole>();
  // The updated booking after an action (the page follows it), or null to just reload.
  actionCompleted = output<PublicBooking | null>();

  submitting = signal(false);
  // The label download has its own loading state so it never blocks the other buttons.
  downloading = signal(false);
  reporting = signal(false);
  reportMessage = signal('');
  protected readonly maxReportLength = MAX_REPORT_MESSAGE_LENGTH;

  protected readonly showContact = computed(
    () =>
      this.booking().counterparty.email !== null ||
      this.booking().counterparty.phoneNumber !== null,
  );

  // In person, until the handover: the preferred pickup day, or "agreed over text".
  protected readonly pickupDayLine = computed<string | null>(() => {
    const b = this.booking();
    if (isParcel(b) || !PICKUP_DAY_STATUSES.has(b.status)) return null;
    return b.preferredPickupDate
      ? `Preferred pickup ${formatCalendarDate(b.preferredPickupDate)}`
      : 'Pickup day: to be agreed';
  });

  // The backend only sends it to the two parties after payment.
  protected readonly pickupAddress = computed(() =>
    isParcel(this.booking()) ? null : this.booking().pickupAddress,
  );

  // While Lendly reviews a booking, neither party can act, except: the customer can still return
  // under an automatic flag, and a flag never blocks a review.
  protected readonly view = computed<CardView>(() => {
    const booking = this.booking();
    const base = CARD_VIEWS[booking.status][this.role()](booking);
    // The mock Z-BOX button goes first on parcel bookings.
    const cell =
      isParcel(booking) && booking.parcelSimulation
        ? { ...base, actions: [CardAction.SimulateParcel, ...base.actions] }
        : base;
    if (!booking.needsAttention) return cell;
    const actions = cell.actions.filter(
      (a) => a === CardAction.Review || (!booking.problemReported && a === CardAction.Returned),
    );
    return { ...cell, actions };
  });

  // On a completed booking the flag is about the payout, which the lender's line already explains.
  protected readonly showAttention = computed(
    () => this.booking().needsAttention && this.booking().status !== BookingStatus.Completed,
  );

  protected isDisabled(action: CardAction): boolean {
    return isDownload(action) ? this.downloading() : this.submitting();
  }

  protected buttonLabel(action: CardAction): string {
    if (action === CardAction.SimulateParcel) {
      const step = this.booking().parcelSimulation;
      if (step) return SIMULATE_LABEL[step];
    }
    return isDownload(action) && this.downloading() ? 'Downloading…' : ACTIONS[action].label;
  }

  act(action: CardAction): void {
    switch (action) {
      case CardAction.Pay:
        return this.pay();
      case CardAction.DownloadDropoffLabel:
        return this.downloadLabel(PacketLeg.Dropoff);
      case CardAction.DownloadReturnLabel:
        return this.downloadLabel(PacketLeg.Return);
      case CardAction.SimulateParcel:
        return this.simulateParcel();
      case CardAction.ReportProblem:
        this.reporting.set(true);
        this.focusAfterRender('.report-box textarea');
        return;
      case CardAction.Refresh:
        this.actionCompleted.emit(this.booking());
        return;
      case CardAction.Review:
        return this.openReview();
      default: {
        const mutation = ACTIONS[action].mutation;
        if (mutation) this.mutate(mutation);
      }
    }
  }

  protected onReportInput(event: Event): void {
    this.reportMessage.set((event.target as HTMLTextAreaElement).value);
  }

  protected closeReport(): void {
    this.reporting.set(false);
    this.reportMessage.set('');
  }

  protected backFromReport(): void {
    this.closeReport();
    this.focusAfterRender(`[data-action="${CardAction.ReportProblem}"]`);
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }

  protected sendReport(): void {
    const message = this.reportMessage().trim();
    this.submitting.set(true);
    this.bookingService.reportProblem(this.booking().id, message || undefined).subscribe({
      next: ({ booking }) => {
        this.submitting.set(false);
        this.closeReport();
        this.alert.show(REPORT_SENT_MESSAGE, AlertType.Success);
        this.actionCompleted.emit(booking);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.alert.show(apiErrorMessage(err, REPORT_FAILED_MESSAGE), AlertType.Error);
        this.actionCompleted.emit(null);
      },
    });
  }

  // The dialog closes with the updated booking, null to reload, or undefined on Cancel.
  private openReview(): void {
    const booking = this.booking();
    this.dialog
      .open<ReviewDialog, ReviewDialogData, PublicBooking | null>(ReviewDialog, {
        data: { bookingId: booking.id, itemTitle: booking.item.title },
        ...DIALOG_SIZE,
      })
      .afterClosed()
      .subscribe((updated) => {
        if (updated === undefined) return;
        if (updated) this.alert.show(REVIEW_SENT_MESSAGE, AlertType.Success);
        this.actionCompleted.emit(updated);
      });
  }

  private mutate(mutation: Mutation): void {
    if (!mutation.confirm) {
      this.run(mutation);
      return;
    }
    this.confirmDialog.ask(mutation.confirm).subscribe((confirmed) => {
      if (confirmed) this.run(mutation);
    });
  }

  private run({ call, success, failure }: Mutation): void {
    this.submitting.set(true);
    call(this.bookingService, this.booking().id).subscribe({
      next: ({ booking }) => {
        this.submitting.set(false);
        this.alert.show(
          typeof success === 'string' ? success : success(booking),
          AlertType.Success,
        );
        this.actionCompleted.emit(booking);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.alert.show(apiErrorMessage(err, failure), AlertType.Error);
        this.actionCompleted.emit(null);
      },
    });
  }

  // The mock Z-BOX press. The booking moves within a minute, so just reload.
  private simulateParcel(): void {
    this.submitting.set(true);
    this.bookingService.simulateParcel(this.booking().id).subscribe({
      next: () => {
        this.submitting.set(false);
        this.alert.show(SIMULATE_DONE_MESSAGE, AlertType.Info);
        this.actionCompleted.emit(null);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        if (err instanceof HttpErrorResponse && err.status === HttpStatusCode.Conflict) {
          this.alert.show(SIMULATE_ALREADY_MESSAGE, AlertType.Info);
        } else {
          this.alert.show(apiErrorMessage(err, SIMULATE_FAILED_MESSAGE), AlertType.Error);
        }
        this.actionCompleted.emit(null);
      },
    });
  }

  private pay(): void {
    this.submitting.set(true);
    this.bookingService.startCheckout(this.booking().id).subscribe({
      // Left `submitting` on success: the page is navigating away to Stripe.
      next: ({ checkoutUrl }) => this.document.location.assign(checkoutUrl),
      error: (err: unknown) => {
        this.submitting.set(false);
        if (err instanceof HttpErrorResponse && err.error?.code === ApiErrorCode.AlreadyPaid) {
          this.actionCompleted.emit(null);
          return;
        }
        this.alert.show(apiErrorMessage(err, PAY_GENERIC_ERROR), AlertType.Error);
        if (err instanceof HttpErrorResponse && err.status === HttpStatusCode.Conflict) {
          this.actionCompleted.emit(null);
        }
      },
    });
  }

  private downloadLabel(leg: PacketLeg): void {
    this.downloading.set(true);
    this.bookingService.downloadPacketLabel(this.booking().id, leg).subscribe({
      next: (blob) => {
        this.downloading.set(false);
        this.triggerBrowserDownload(blob, leg);
      },
      error: (err: unknown) => {
        this.downloading.set(false);
        const errorBody = err instanceof HttpErrorResponse ? (err.error as unknown) : null;
        extractDownloadErrorMessage(errorBody).then((message) =>
          this.alert.show(message, AlertType.Error),
        );
        if (err instanceof HttpErrorResponse && err.status === HttpStatusCode.Conflict) {
          this.actionCompleted.emit(null);
        }
      },
    });
  }

  private triggerBrowserDownload(blob: Blob, leg: PacketLeg): void {
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = `lendly-${leg}-label-${this.booking().id}.pdf`;
    this.document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
