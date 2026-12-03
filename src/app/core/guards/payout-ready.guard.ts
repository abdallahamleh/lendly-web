import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { catchError, map, of } from 'rxjs';
import { Connect } from '../services/connect';
import { AppRoutes } from '../enums/routes.enum';

// Client-side convenience; the API's requirePayoutReady is the real check.
// Asks the API because Stripe, not the SPA, decides payout readiness.
export const payoutReadyGuard: CanActivateFn = () => {
  const connect = inject(Connect);
  const router = inject(Router);
  const toConnect = router.createUrlTree(['/', AppRoutes.Connect]);

  return connect.getStatus().pipe(
    map((status) => (status.payoutsEnabled ? true : toConnect)),
    catchError(() => of(toConnect)),
  );
};
