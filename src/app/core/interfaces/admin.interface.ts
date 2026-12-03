import type { BookingStatus } from '../enums/booking-status.enum';

export interface AdminParty {
  name: string | null;
  email: string;
}

export interface AdminBooking {
  id: string;
  status: BookingStatus;
  reason: string | null;
  message: string | null;
  flaggedAt: string | null;
  itemTitle: string;
  lender: AdminParty;
  customer: AdminParty;
  paymentError: string | null;
  packetError: string | null;
  charged: boolean;
}

export interface AdminBookingListResponse {
  bookings: AdminBooking[];
}

export interface AdminResolveResponse {
  // Present on a cancel of a charged booking: refund it by hand in Stripe.
  note?: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  isLender: boolean;
  isAdmin: boolean;
  blockedAt: string | null;
  createdAt: string;
}

export interface AdminUserListResponse {
  users: AdminUser[];
  total: number;
}

export interface AdminUserResponse {
  user: AdminUser;
}
