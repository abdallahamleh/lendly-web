import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Auth } from '../services/auth';
import { Alert } from '../services/alert';
import { AlertType } from '../enums/alert-type.enum';
import { AppRoutes } from '../enums/routes.enum';

const BECOME_LENDER_MESSAGE = 'Become a lender in Settings to list tools.';

// Client-side convenience only; the API's requireLender is the real check.
// Runs after authGuard and onboardedGuard; Angular still calls it for a
// visitor they turn away, so the alert is only for an onboarded customer.
export const requireLenderGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  const alert = inject(Alert);
  const user = auth.currentUser();

  if (user?.isLender) {
    return true;
  }
  if (user?.isOnboarded) {
    alert.show(BECOME_LENDER_MESSAGE, AlertType.Info);
  }
  return router.createUrlTree(['/', AppRoutes.Settings]);
};
