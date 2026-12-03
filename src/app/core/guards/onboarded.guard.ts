import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Auth } from '../services/auth';
import { safeReturnUrl } from '../utils/return-url';
import { AppRoutes } from '../enums/routes.enum';

// Lets visitors through (Home is public); pair with authGuard where a session is required.
export const onboardedGuard: CanActivateFn = (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const user = auth.currentUser();

  if (!user) {
    return true;
  }

  const isOnboardingRoute = state.url.startsWith(`/${AppRoutes.Onboarding}`);

  if (!user.isOnboarded && !isOnboardingRoute) {
    return router.createUrlTree(['/', AppRoutes.Onboarding], {
      queryParams: { returnUrl: safeReturnUrl(state.url) },
    });
  }

  if (user.isOnboarded && isOnboardingRoute) {
    return router.createUrlTree(['/', AppRoutes.Home]);
  }

  return true;
};
