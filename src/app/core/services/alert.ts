import { Service, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AlertType } from '../enums/alert-type.enum';

const TIMED_DURATION_MS = 10000;
const PERSISTENT_TYPES = [AlertType.Warning, AlertType.Error];

@Service()
export class Alert {
  private snackBar = inject(MatSnackBar);

  show(message: string, type: AlertType): void {
    const persistent = PERSISTENT_TYPES.includes(type);
    this.snackBar.open(message, persistent ? 'Dismiss' : undefined, {
      duration: persistent ? undefined : TIMED_DURATION_MS,
      horizontalPosition: 'center',
      verticalPosition: 'top',
      panelClass: [`alert-${type}`],
      // Errors interrupt the screen reader; the rest wait their turn.
      politeness: type === AlertType.Error ? 'assertive' : 'polite',
    });
  }
}
