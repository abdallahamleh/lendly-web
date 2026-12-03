// Error codes the backend puts in an HTTP error body's `code` field so the
// frontend can branch on them without matching free-text messages.
export enum ApiErrorCode {
  ConnectRequired = 'connect_required',
  EmailNotVerified = 'email_not_verified',
  CurrentPasswordIncorrect = 'current_password_incorrect',
  NoPasswordSet = 'no_password_set',
  AlreadyPaid = 'already_paid',
  AccountBlocked = 'account_blocked',
}
