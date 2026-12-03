export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel: string;
  /** Defaults to "Cancel". */
  cancelLabel?: string;
  /** Colors the confirm button as a warning, for actions that can't be undone. */
  destructive?: boolean;
}
