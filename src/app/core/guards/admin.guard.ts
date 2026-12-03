import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Auth } from '../services/auth';
import { AppRoutes } from '../enums/routes.enum';

/** Client-side convenience: the admin API itself 404s anyone without the is_admin flag. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  return auth.currentUser()?.isAdmin ? true : router.createUrlTree(['/', AppRoutes.Home]);
};
