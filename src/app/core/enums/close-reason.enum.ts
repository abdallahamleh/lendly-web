// Why a booking was closed (the API's CLOSE_REASONS), shown on the card.
export enum CloseReason {
  Declined = 'declined',
  DecisionExpired = 'decision_expired',
  OtherRequestAccepted = 'other_request_accepted',
  ItemWithdrawn = 'item_withdrawn',
  PaymentExpired = 'payment_expired',
  HandoverExpired = 'handover_expired',
  PacketCancelledExternally = 'packet_cancelled_externally',
  CancelledByCustomer = 'cancelled_by_customer',
  CancelledByLender = 'cancelled_by_lender',
  CancelledByLendly = 'cancelled_by_lendly',
}
