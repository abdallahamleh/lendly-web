import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Connect } from '../../../core/services/connect';
import { Auth } from '../../../core/services/auth';
import { AppRoutes } from '../../../core/enums/routes.enum';

@Component({
  selector: 'app-connect-page',
  imports: [MatButtonModule, MatCardModule, MatProgressBarModule, RouterLink],
  templateUrl: './connect-page.html',
  styleUrl: './connect-page.scss',
})
export class ConnectPage implements OnInit {
  protected readonly AppRoutes = AppRoutes;

  private connect = inject(Connect);
  private router = inject(Router);
  private auth = inject(Auth);

  submitting = signal(false);
  checking = signal(true);
  // A Stripe account already exists but isn't finished, so the button reads "Continue setup".
  hasAccount = signal(false);

  protected readonly emailUnverified = computed(() => !this.auth.currentUser()?.emailVerified);

  ngOnInit(): void {
    // The email may have been verified in another tab; refresh so payout
    // setup isn't blocked until a reload.
    this.auth.refreshCurrentUser().subscribe();

    this.connect.getStatus().subscribe({
      next: (status) => {
        if (status.payoutsEnabled) {
          this.router.navigate(['/', AppRoutes.Items, 'new']);
        } else {
          this.hasAccount.set(status.hasAccount);
          this.checking.set(false);
        }
      },
      error: () => this.checking.set(false),
    });
  }

  startOnboarding(): void {
    if (this.emailUnverified()) return;

    this.submitting.set(true);
    this.connect.startOnboarding().subscribe({ error: () => this.submitting.set(false) });
  }
}
