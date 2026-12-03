import { Component, ElementRef, OnInit, computed, inject, signal } from '@angular/core';
import { DateAdapter, MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { PacketaPicker } from '../../../shared/packeta-picker/packeta-picker';
import { StarRating } from '../../../shared/star-rating/star-rating';
import { Item } from '../../../core/services/item';
import { Booking } from '../../../core/services/booking';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { DayMonthYearDateAdapter } from '../../../core/utils/day-month-year-date-adapter';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { CATEGORY_LABELS, ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { integerValidator } from '../../../core/utils/number-validators';
import { formatMonthYear } from '../../../core/utils/date-format';
import { outLabel } from '../../../core/utils/out-label';
import { ratingLabel, reviewCount } from '../../../core/utils/rating';
import { DirtyErrorStateMatcher } from '../../../core/utils/dirty-error-state-matcher';
import type { ItemDetail } from '../../../core/interfaces/item.interface';
import type { PacketaPickupPoint } from '../../../core/interfaces/packeta.interface';
import { focusFirstInvalid } from '../../../core/utils/focus';

// Mirror the API: MIN_BOOKING_TOTAL_CZK / MAX_RENTAL_DAYS (bookings/statuses.ts).
const MIN_BOOKING_TOTAL_CZK = 100;
const MAX_RENTAL_DAYS = 14;

const NOT_FOUND_MESSAGE = 'This listing could not be found.';
const LOAD_ERROR_MESSAGE = 'Could not load this listing. Please try again.';
const GENERIC_BOOKING_ERROR = 'Could not request this booking. Please try again.';
const EMAIL_NOT_VERIFIED_ERROR =
  'Verify your email address before booking — check your inbox or resend it from Settings.';
const REQUEST_SENT_MESSAGE = "Request sent — you'll be notified once the lender responds.";

const BOOKING_QUERY_PARAM = 'booking';

// The preferred pickup day is 2–4 days after the request (checked by the API too).
const MIN_PICKUP_DAYS_AHEAD = 2;
const MAX_PICKUP_DAYS_AHEAD = 4;

// The date N days from today on the Prague calendar (as the API counts it), whatever the
// browser's time zone.
function daysFromToday(days: number): Date {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' })
    .format(new Date())
    .split('-')
    .map(Number);
  return new Date(year, month - 1, day + days);
}

// From the local date parts: toISOString() would shift to UTC and can change the day.
function toIsoDate(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

@Component({
  selector: 'app-item-detail-page',
  // Only this page uses a datepicker, so its adapter stays out of the initial bundle.
  providers: [
    provideNativeDateAdapter(),
    { provide: DateAdapter, useClass: DayMonthYearDateAdapter },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
  ],
  imports: [
    MatCardModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatProgressBarModule,
    PacketaPicker,
    RouterLink,
    StarRating,
  ],
  templateUrl: './item-detail-page.html',
  styleUrl: './item-detail-page.scss',
})
export class ItemDetailPage implements OnInit {
  protected readonly ItemHandoverMethod = ItemHandoverMethod;
  protected readonly ItemStatus = ItemStatus;
  protected readonly AppRoutes = AppRoutes;
  protected readonly outLabel = outLabel;
  protected readonly formatMonthYear = formatMonthYear;
  protected readonly reviewCount = reviewCount;
  protected readonly ratingLabel = ratingLabel;
  protected readonly maxDays = MAX_RENTAL_DAYS;
  protected readonly daysErrorMatcher = new DirtyErrorStateMatcher();

  private route = inject(ActivatedRoute);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private itemService = inject(Item);
  private bookingService = inject(Booking);
  private auth = inject(Auth);
  private alert = inject(Alert);

  item = signal<ItemDetail | null>(null);
  loadErrorMessage = signal<string | null>(null);
  canRetryLoad = signal(false);
  submitting = signal(false);
  packetaPickupPointId = signal<string | null>(null);
  packetaPickupPointName = signal<string | null>(null);

  protected readonly isOwner = computed(
    () => this.auth.currentUser()?.id === this.item()?.lenderId,
  );
  protected readonly isOut = computed(() => this.item()?.availability === ItemAvailability.Out);

  // The fewest days that reach MIN_BOOKING_TOTAL_CZK; the API rejects a smaller total.
  readonly minDays = computed(() => {
    const item = this.item();
    if (!item) return 1;
    return Math.max(1, Math.ceil(MIN_BOOKING_TOTAL_CZK / item.pricePerDayCzk));
  });

  // Fixed when the page opens; the API is the real check.
  protected readonly minPickupDaysAhead = MIN_PICKUP_DAYS_AHEAD;
  protected readonly maxPickupDaysAhead = MAX_PICKUP_DAYS_AHEAD;
  protected readonly minPickupDate = daysFromToday(MIN_PICKUP_DAYS_AHEAD);
  protected readonly maxPickupDate = daysFromToday(MAX_PICKUP_DAYS_AHEAD);

  bookingForm = this.fb.nonNullable.group({
    days: [1, [Validators.required, integerValidator]],
    // In person only. Neither a date nor the box ticked means the same as the box.
    preferredPickupDate: [null as Date | null],
    agreeOverText: [false],
  });

  private readonly days = toSignal(this.bookingForm.controls.days.valueChanges, {
    initialValue: 1,
  });

  // The rental fee the customer pays, as the API's computeQuote (bookings/quote.ts) computes it.
  readonly quote = computed(() => {
    const days = this.days() ?? 0;
    return { days, rentalFeeCzk: days * (this.item()?.pricePerDayCzk ?? 0) };
  });

  constructor() {
    // Ticking "agree over text" clears and disables the picker; unticking re-enables it empty.
    this.bookingForm.controls.agreeOverText.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((agree) => {
        const date = this.bookingForm.controls.preferredPickupDate;
        date.setValue(null);
        if (agree) date.disable();
        else date.enable();
      });
  }

  ngOnInit(): void {
    this.loadItem();
  }

  loadItem(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.loadErrorMessage.set(null);
    this.itemService.getById(id).subscribe({
      next: (res) => {
        this.item.set(res.item);
        const days = this.bookingForm.controls.days;
        days.addValidators([Validators.min(this.minDays()), Validators.max(MAX_RENTAL_DAYS)]);
        days.setValue(this.minDays());
      },
      error: (err: unknown) => {
        // Only a 404 means the listing is gone; anything else may work on a retry.
        const notFound = err instanceof HttpErrorResponse && err.status === 404;
        this.canRetryLoad.set(!notFound);
        this.loadErrorMessage.set(notFound ? NOT_FOUND_MESSAGE : LOAD_ERROR_MESSAGE);
      },
    });
  }

  protected categoryLabel(category: ItemCategory): string {
    return CATEGORY_LABELS[category];
  }

  onPickupPointSelected(point: PacketaPickupPoint): void {
    this.packetaPickupPointName.set(point.name);
  }

  submitBooking(): void {
    if (this.bookingForm.invalid) {
      this.bookingForm.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }

    const item = this.item();
    if (!item || this.isOut()) return;

    const requiresPickupPoint = item.handoverMethod === ItemHandoverMethod.BoxFitting;
    const pickupPointId = this.packetaPickupPointId();
    if (requiresPickupPoint && !pickupPointId) return;

    const { days, preferredPickupDate, agreeOverText } = this.bookingForm.getRawValue();
    const pickupDate =
      !requiresPickupPoint && !agreeOverText && preferredPickupDate
        ? toIsoDate(preferredPickupDate)
        : undefined;

    this.submitting.set(true);
    this.bookingService
      .request(
        item.id,
        days,
        pickupPointId ?? undefined,
        this.packetaPickupPointName() ?? undefined,
        pickupDate,
      )
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.alert.show(REQUEST_SENT_MESSAGE, AlertType.Success);
          this.router.navigate(['/', AppRoutes.MyBookings], {
            queryParams: { [BOOKING_QUERY_PARAM]: res.booking.id },
          });
        },
        error: (err: unknown) => {
          this.submitting.set(false);

          if (
            err instanceof HttpErrorResponse &&
            err.status === 403 &&
            err.error?.code === ApiErrorCode.EmailNotVerified
          ) {
            this.alert.show(EMAIL_NOT_VERIFIED_ERROR, AlertType.Error);
            return;
          }

          this.alert.show(apiErrorMessage(err, GENERIC_BOOKING_ERROR), AlertType.Error);
        },
      });
  }
}
