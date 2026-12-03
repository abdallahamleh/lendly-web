import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { Auth } from '../../../core/services/auth';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { VerificationStatus } from '../../../core/enums/verification-status.enum';
import { NETWORK_ERROR_MESSAGE } from '../../../core/utils/error-messages';

const INVALID_LINK_MESSAGE = 'This verification link is invalid or has expired.';

@Component({
  selector: 'app-verify-email-page',
  imports: [RouterLink, MatCardModule],
  templateUrl: './verify-email-page.html',
})
export class VerifyEmailPage implements OnInit {
  protected readonly AppRoutes = AppRoutes;
  protected readonly VerificationStatus = VerificationStatus;

  protected auth = inject(Auth);
  private route = inject(ActivatedRoute);

  status = signal<VerificationStatus>(VerificationStatus.Pending);
  errorMessage = signal<string>(INVALID_LINK_MESSAGE);

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token') ?? '';
    this.auth.verifyEmail(token).subscribe({
      next: () => {
        this.status.set(VerificationStatus.Success);
        // Logged in already: refresh so the nav bar and Settings show it verified.
        if (this.auth.isAuthenticated()) {
          this.auth.refreshCurrentUser().subscribe();
        }
      },
      error: (err: { status?: number }) => {
        // A verified user reopening the spent link gets a confirmation, not "invalid".
        if (this.auth.isAuthenticated() && this.auth.currentUser()?.emailVerified) {
          this.status.set(VerificationStatus.AlreadyVerified);
          return;
        }

        this.errorMessage.set(!err.status ? NETWORK_ERROR_MESSAGE : INVALID_LINK_MESSAGE);
        this.status.set(VerificationStatus.Error);
      },
    });
  }
}
