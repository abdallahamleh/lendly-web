import { BookingFilterTab } from '../../core/enums/booking-filter-tab.enum';
import { BookingStatus } from '../../core/enums/booking-status.enum';

// Which statuses fall under each tab on My bookings (both Renting and Lending).
export const STATUSES_BY_TAB: Record<BookingFilterTab, BookingStatus[]> = {
  [BookingFilterTab.Pending]: [BookingStatus.Pending],
  [BookingFilterTab.Upcoming]: [
    BookingStatus.AwaitingPayment,
    BookingStatus.Paid,
    BookingStatus.HandedOver,
  ],
  [BookingFilterTab.Active]: [BookingStatus.Active, BookingStatus.Returning],
  [BookingFilterTab.Past]: [
    BookingStatus.Completed,
    BookingStatus.Rejected,
    BookingStatus.Cancelled,
  ],
};

// The reverse lookup: where a booking lives, for deep links and for following
// a booking to its new tab after an action.
export const TAB_BY_STATUS: Record<BookingStatus, BookingFilterTab> = {
  [BookingStatus.Pending]: BookingFilterTab.Pending,
  [BookingStatus.AwaitingPayment]: BookingFilterTab.Upcoming,
  [BookingStatus.Paid]: BookingFilterTab.Upcoming,
  [BookingStatus.HandedOver]: BookingFilterTab.Upcoming,
  [BookingStatus.Active]: BookingFilterTab.Active,
  [BookingStatus.Returning]: BookingFilterTab.Active,
  [BookingStatus.Completed]: BookingFilterTab.Past,
  [BookingStatus.Rejected]: BookingFilterTab.Past,
  [BookingStatus.Cancelled]: BookingFilterTab.Past,
};
