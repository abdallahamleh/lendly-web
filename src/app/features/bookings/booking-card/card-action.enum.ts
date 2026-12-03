// The buttons a booking card can show (picked by the table in booking-card.ts).
// The two handover values share an endpoint but have different wording.
export enum CardAction {
  Pay = 'pay',
  Accept = 'accept',
  Reject = 'reject',
  Cancel = 'cancel',
  PickedUp = 'picked_up',
  HandedOver = 'handed_over',
  Returned = 'returned',
  ReceivedBack = 'received_back',
  DownloadDropoffLabel = 'download_dropoff_label',
  DownloadReturnLabel = 'download_return_label',
  SimulateParcel = 'simulate_parcel',
  ReportProblem = 'report_problem',
  Refresh = 'refresh',
  Review = 'review',
}
