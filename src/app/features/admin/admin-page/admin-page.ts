import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Admin } from '../../../core/services/admin';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AdminAction } from '../../../core/enums/admin-action.enum';
import { AdminTab } from '../../../core/enums/admin-tab.enum';
import { BookingStatus } from '../../../core/enums/booking-status.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { formatDateTime } from '../../../core/utils/date-format';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { AdminUsers } from '../admin-users/admin-users';
import type { ConfirmDialogData } from '../../../core/interfaces/confirm-dialog.interface';
import type { AdminBooking } from '../../../core/interfaces/admin.interface';

const CONFIRM: Record<AdminAction, (itemTitle: string) => ConfirmDialogData> = {
  [AdminAction.Complete]: (itemTitle) => ({
    title: 'Complete booking?',
    message: `Complete the booking for “${itemTitle}”? If the card was charged, the lender is paid out.`,
    confirmLabel: 'Complete',
  }),
  [AdminAction.Cancel]: (itemTitle) => ({
    title: 'Cancel booking?',
    message: `Cancel the booking for “${itemTitle}”? A reserved card is released; a charged card must be refunded in Stripe.`,
    confirmLabel: 'Cancel booking',
    cancelLabel: 'Keep booking',
    destructive: true,
  }),
  [AdminAction.Clear]: (itemTitle) => ({
    title: 'Clear flag?',
    message: `Clear the flag on “${itemTitle}”? Automation resumes for this booking.`,
    confirmLabel: 'Clear flag',
  }),
};
const DONE: Record<AdminAction, string> = {
  [AdminAction.Complete]: 'Booking completed',
  [AdminAction.Cancel]: 'Booking canceled',
  [AdminAction.Clear]: 'Flag cleared',
};
// Readable labels for the API's needsAttentionReason codes (set by "Report a
// problem" and the sweeper); an unknown code is shown as-is.
const REASON_LABELS: Record<string, string> = {
  reported_by_customer: 'Reported by the customer',
  reported_by_lender: 'Reported by the lender',
  capture_failed: 'Capture failed',
  transfer_failed: 'Transfer failed',
  release_failed: 'Release failed',
  not_collected_or_refused: 'Not collected or refused',
  stale_handed_over: 'Stuck in handover',
  stale_returning: 'Stuck in return',
  stale_active: 'Overdue rental',
};
// Flags the job raises while a booking stays stuck or overdue; it raises them again after a Clear.
const STALE_REASONS = new Set(['stale_handed_over', 'stale_returning', 'stale_active']);
const STATUS_LABELS: Record<BookingStatus, string> = {
  [BookingStatus.Pending]: 'Pending',
  [BookingStatus.AwaitingPayment]: 'Awaiting payment',
  [BookingStatus.Paid]: 'Paid',
  [BookingStatus.HandedOver]: 'Handed over',
  [BookingStatus.Active]: 'Active',
  [BookingStatus.Returning]: 'Returning',
  [BookingStatus.Completed]: 'Completed',
  [BookingStatus.Rejected]: 'Rejected',
  [BookingStatus.Cancelled]: 'Canceled',
};
const TAB_LABELS: Record<AdminTab, string> = {
  [AdminTab.Flagged]: 'Flagged bookings',
  [AdminTab.Users]: 'Users',
};
const LOAD_ERROR = 'Could not load flagged bookings. Please try again.';
const RESOLVE_ERROR = 'Could not update this booking. Please try again.';

@Component({
  selector: 'app-admin-page',
  imports: [MatButtonModule, MatCardModule, MatProgressBarModule, AdminUsers],
  templateUrl: './admin-page.html',
  styleUrl: './admin-page.scss',
})
export class AdminPage implements OnInit {
  protected readonly AdminAction = AdminAction;
  protected readonly BookingStatus = BookingStatus;
  protected readonly AdminTab = AdminTab;
  protected readonly formatDateTime = formatDateTime;
  protected readonly tabs = Object.values(AdminTab);
  protected readonly tabLabels = TAB_LABELS;

  private adminService = inject(Admin);
  private alert = inject(Alert);
  private confirmDialog = inject(Confirm);

  activeTab = signal<AdminTab>(AdminTab.Flagged);
  bookings = signal<AdminBooking[]>([]);
  loading = signal(true);
  loadErrorMessage = signal<string | null>(null);
  busyId = signal<string | null>(null);

  // A rejected or canceled booking only gets flagged when its card hold
  // couldn't be released. Nothing is left to cancel or complete: the admin
  // checks Stripe and clears the flag so the release is retried.
  protected isClosedUnreleased(b: AdminBooking): boolean {
    return b.status === BookingStatus.Rejected || b.status === BookingStatus.Cancelled;
  }

  // A lateness flag on a booking that is still open: Clear alone is undone by the next check.
  protected isStale(b: AdminBooking): boolean {
    return (
      b.reason !== null &&
      STALE_REASONS.has(b.reason) &&
      b.status !== BookingStatus.Completed &&
      !this.isClosedUnreleased(b)
    );
  }

  protected reasonLabel(reason: string | null): string {
    if (!reason) return 'Unknown';
    return REASON_LABELS[reason] ?? reason;
  }

  protected statusLabel(status: BookingStatus): string {
    return STATUS_LABELS[status] ?? status;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadErrorMessage.set(null);
    this.adminService.flagged().subscribe({
      next: ({ bookings }) => {
        this.bookings.set(bookings);
        this.loading.set(false);
      },
      error: () => {
        this.bookings.set([]);
        this.loadErrorMessage.set(LOAD_ERROR);
        this.loading.set(false);
      },
    });
  }

  resolve(booking: AdminBooking, action: AdminAction): void {
    this.confirmDialog.ask(CONFIRM[action](booking.itemTitle)).subscribe((confirmed) => {
      if (confirmed) this.submit(booking, action);
    });
  }

  private submit(booking: AdminBooking, action: AdminAction): void {
    this.busyId.set(booking.id);
    this.adminService.resolve(booking.id, action).subscribe({
      next: (res) => {
        this.busyId.set(null);
        // A charged cancel: the backend says to refund it by hand in Stripe.
        if (res.note) this.alert.show(res.note, AlertType.Warning);
        else this.alert.show(DONE[action], AlertType.Success);
        this.load();
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.alert.show(apiErrorMessage(err, RESOLVE_ERROR), AlertType.Error);
        this.load();
      },
    });
  }
}
