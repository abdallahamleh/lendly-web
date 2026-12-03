// What the administrator can do with a flagged booking (POST /admin/bookings/:id/resolve).
export enum AdminAction {
  Complete = 'complete',
  Cancel = 'cancel',
  Clear = 'clear',
}
