export enum VerificationStatus {
  Pending = 'pending',
  Success = 'success',
  Error = 'error',
  /** A logged-in user's link failed to verify because they're already verified. */
  AlreadyVerified = 'already_verified',
}
