import type { BookingRole } from '../enums/booking-role.enum';
import type { BookingStatus } from '../enums/booking-status.enum';
import type { CloseReason } from '../enums/close-reason.enum';
import type { ItemHandoverMethod } from '../enums/item-handover-method.enum';
import type { ParcelSimulationStep } from '../enums/parcel-simulation-step.enum';

// The customer's rating of a completed rental; both parties see it.
export interface BookingReview {
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface PublicBooking {
  id: string;
  status: BookingStatus;
  rentalDays: number;
  dueAt: string | null;
  closeReason: CloseReason | null;
  needsAttention: boolean;
  // The flag came from "Report a problem" (not an automatic one).
  problemReported: boolean;
  overdue: boolean;
  // The deadline of the current state (decision, payment or handover); otherwise null.
  deadline: string | null;
  // In-person `paid` only: the pending first tap and until when it can be confirmed.
  handoverPendingBy: BookingRole | null;
  handoverPendingUntil: string | null;
  // In person only: the preferred pickup day ('YYYY-MM-DD'); null = agree over text. Informational.
  preferredPickupDate: string | null;
  // The pickup address; null before payment, after the rental and for parcel bookings.
  pickupAddress: string | null;
  rentalFeeCzk: number;
  lenderPayoutCzk: number;
  packetaCustomerPickupPointId: string | null;
  packetaCustomerPickupPointName: string | null;
  // Per viewer: the lender sees the drop-off barcode, the customer the return one.
  packetaDropoffBarcode: string | null;
  packetaReturnBarcode: string | null;
  canDownloadDropoffLabel: boolean;
  canDownloadReturnLabel: boolean;
  // Mock Z-BOX: the step this viewer may simulate now; null when none is due.
  parcelSimulation: ParcelSimulationStep | null;
  review: BookingReview | null;
  // Customer viewer only: completed, within the review window, not yet rated.
  canReview: boolean;
  item: {
    id: string;
    title: string;
    pricePerDayCzk: number;
    photoUrl: string | null;
    handoverMethod: ItemHandoverMethod;
  };
  counterparty: {
    id: string;
    name: string | null;
    email: string | null;
    phoneNumber: string | null;
  };
}

export interface BookingResponse {
  booking: PublicBooking;
}

export interface BookingListResponse {
  bookings: PublicBooking[];
}

// One section of My bookings: null bookings until the first load finishes.
export interface BookingListState {
  bookings: PublicBooking[] | null;
  loading: boolean;
  error: boolean;
}

export interface CheckoutResponse {
  checkoutUrl: string;
}
