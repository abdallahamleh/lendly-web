import type { ConfirmDialogData } from '../../core/interfaces/confirm-dialog.interface';

// Shared by My listings and Edit listing.
export const RETIRE_CONFIRM: ConfirmDialogData = {
  title: 'Retire listing?',
  message: 'Retire this listing? Pending requests will be declined. This cannot be undone.',
  confirmLabel: 'Retire',
  destructive: true,
};
