import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Connect } from '../../../core/services/connect';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { ConnectReturnState } from '../../../core/enums/connect-return-state.enum';

// Where Stripe sends the lender back after onboarding. Stripe returns here
// whether or not setup finished, so it re-checks the status with the API.
@Component({
  selector: 'app-connect-return-page',
  imports: [MatButtonModule, MatCardModule],
  templateUrl: './connect-return-page.html',
})
export class ConnectReturnPage implements OnInit {
  protected readonly ConnectReturnState = ConnectReturnState;

  private connect = inject(Connect);
  private router = inject(Router);
  private alert = inject(Alert);

  state = signal<ConnectReturnState>(ConnectReturnState.Checking);
  submitting = signal(false);

  ngOnInit(): void {
    this.connect.getStatus().subscribe({
      next: (status) => {
        if (status.payoutsEnabled) {
          this.alert.show('Payouts are set up. You can now list tools.', AlertType.Success);
          this.router.navigate(['/', AppRoutes.Items, 'new']);
        } else {
          this.state.set(ConnectReturnState.Incomplete);
        }
      },
      error: () => this.state.set(ConnectReturnState.Failed),
    });
  }

  continueSetup(): void {
    this.submitting.set(true);
    this.connect.startOnboarding().subscribe({ error: () => this.submitting.set(false) });
  }
}
