import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Auth } from '../services/auth';
import { AppRoutes } from '../enums/routes.enum';
import { safeReturnUrl } from '../utils/return-url';

// Keeps a logged-in user off the auth pages: sends them to a safe returnUrl, or Home.
export const guestGuard: CanActivateFn = (route) => {
  const auth = inject(Auth);
  const router = inject(Router);

  if (auth.isAuthenticated()) {
    const returnUrl = safeReturnUrl(route.queryParamMap.get('returnUrl'));
    return returnUrl ? router.parseUrl(returnUrl) : router.createUrlTree(['/', AppRoutes.Home]);
  }

  return true;
};
