import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Booking } from '../../core/services/booking';
import { Alert } from '../../core/services/alert';
import { AlertType } from '../../core/enums/alert-type.enum';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import type { PublicBooking } from '../../core/interfaces/booking.interface';
import type { ReviewDialogData } from '../../core/interfaces/review-dialog.interface';
import { StarRating } from '../star-rating/star-rating';

// Mirrors the backend's review comment limit.
const MAX_REVIEW_COMMENT_LENGTH = 500;
const REVIEW_FAILED_MESSAGE = 'Could not send your review. Please try again.';

// Sends the review itself. Closes with the updated booking on success,
// with null after a 409 (the card is out of date and reloads), and with
// undefined on Cancel / Escape. Any other error keeps it open to retry.
@Component({
  selector: 'app-review-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, StarRating],
  templateUrl: './review-dialog.html',
  styleUrl: './review-dialog.scss',
})
export class ReviewDialog {
  protected readonly data = inject<ReviewDialogData>(MAT_DIALOG_DATA);
  private dialogRef = inject<MatDialogRef<ReviewDialog, PublicBooking | null>>(MatDialogRef);
  private bookingService = inject(Booking);
  private alert = inject(Alert);

  protected readonly maxCommentLength = MAX_REVIEW_COMMENT_LENGTH;
  rating = signal<number | null>(null);
  comment = signal('');
  submitting = signal(false);

  protected onCommentInput(event: Event): void {
    this.comment.set((event.target as HTMLTextAreaElement).value);
  }

  cancel(): void {
    this.dialogRef.close();
  }

  submit(): void {
    const rating = this.rating();
    if (rating === null || this.submitting()) return;
    this.submitting.set(true);
    // Escape or a backdrop click can't close it mid-request.
    this.dialogRef.disableClose = true;
    this.bookingService
      .review(this.data.bookingId, rating, this.comment().trim() || undefined)
      .subscribe({
        next: ({ booking }) => this.dialogRef.close(booking),
        error: (err: unknown) => {
          this.submitting.set(false);
          this.dialogRef.disableClose = false;
          this.alert.show(apiErrorMessage(err, REVIEW_FAILED_MESSAGE), AlertType.Error);
          if (err instanceof HttpErrorResponse && err.status === HttpStatusCode.Conflict) {
            this.dialogRef.close(null);
          }
        },
      });
  }
}
