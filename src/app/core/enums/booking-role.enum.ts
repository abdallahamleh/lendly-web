// The viewer's relationship to a booking, as passed into BookingCard so it
// knows whose confirmations/actions ("my" vs "the other party's") to show.
export enum BookingRole {
  Customer = 'customer',
  Lender = 'lender',
}
