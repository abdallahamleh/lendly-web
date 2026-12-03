import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { BookingFilterTab } from '../../../core/enums/booking-filter-tab.enum';
import { BookingRole } from '../../../core/enums/booking-role.enum';
import { BookingCard } from '../booking-card/booking-card';
import { STATUSES_BY_TAB, TAB_BY_STATUS } from '../booking-tabs';
import type { BookingListState, PublicBooking } from '../../../core/interfaces/booking.interface';

const LOAD_ERROR_MESSAGE = 'Could not load your bookings. Please try again.';
const LENDER_LOAD_ERROR_MESSAGE = 'Could not load bookings for your listings. Please try again.';

const TABS: BookingFilterTab[] = [
  BookingFilterTab.Pending,
  BookingFilterTab.Upcoming,
  BookingFilterTab.Active,
  BookingFilterTab.Past,
];

const TAB_LABELS: Record<BookingFilterTab, string> = {
  [BookingFilterTab.Pending]: 'Pending',
  [BookingFilterTab.Upcoming]: 'Upcoming',
  [BookingFilterTab.Active]: 'Active',
  [BookingFilterTab.Past]: 'Past',
};

function firstNonEmptyTab(bookings: PublicBooking[]): BookingFilterTab {
  return (
    TABS.find((tab) => bookings.some((b) => TAB_BY_STATUS[b.status] === tab)) ??
    BookingFilterTab.Pending
  );
}

// One side of My bookings (Renting or Lending). The page loads the bookings;
// this splits them into tabs.
@Component({
  selector: 'app-booking-list',
  imports: [BookingCard, MatButtonModule, MatProgressBarModule],
  templateUrl: './booking-list.html',
  styleUrl: './booking-list.scss',
})
export class BookingList {
  role = input.required<BookingRole>();
  state = input.required<BookingListState>();
  // The booking the page is following (deep link or last action).
  focusId = input<string | null>(null);

  // Asks the page to reload this section and follow the given booking (null keeps the tab).
  reload = output<string | null>();

  protected readonly tabs = TABS;
  protected readonly tabLabels = TAB_LABELS;

  private readonly all = computed(() => this.state().bookings);

  // The followed booking's tab when it's in this list; otherwise keep the
  // current tab, or open the first non-empty one after the first load.
  readonly activeTab = linkedSignal<
    { all: PublicBooking[] | null; focusId: string | null },
    BookingFilterTab
  >({
    source: () => ({ all: this.all(), focusId: this.focusId() }),
    computation: ({ all, focusId }, previous) => {
      if (!all) return previous?.value ?? BookingFilterTab.Pending;
      const focused = focusId ? all.find((b) => b.id === focusId) : undefined;
      if (focused) return TAB_BY_STATUS[focused.status];
      if (previous?.source.all) return previous.value;
      return firstNonEmptyTab(all);
    },
  });

  readonly bookings = computed(() => {
    const statuses = STATUSES_BY_TAB[this.activeTab()];
    return (this.all() ?? []).filter((b) => statuses.includes(b.status));
  });

  protected readonly emptyMessage = computed(() =>
    this.role() === BookingRole.Lender
      ? 'No bookings for your listings here.'
      : 'No bookings here.',
  );
  protected readonly loadErrorMessage = computed(() =>
    this.role() === BookingRole.Lender ? LENDER_LOAD_ERROR_MESSAGE : LOAD_ERROR_MESSAGE,
  );

  selectTab(tab: BookingFilterTab): void {
    this.activeTab.set(tab);
  }
}
