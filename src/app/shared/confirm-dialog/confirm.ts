import { Service, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { map, type Observable } from 'rxjs';
import { ConfirmDialog } from './confirm-dialog';
import { DIALOG_SIZE } from '../dialog-size';
import type { ConfirmDialogData } from '../../core/interfaces/confirm-dialog.interface';

@Service()
export class Confirm {
  private dialog = inject(MatDialog);

  /** Emits once: true if the user confirmed, false on cancel, Escape or backdrop click. */
  ask(data: ConfirmDialogData): Observable<boolean> {
    return this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data,
        role: data.destructive ? 'alertdialog' : 'dialog',
        ...DIALOG_SIZE,
      })
      .afterClosed()
      .pipe(map((result) => result === true));
  }
}
