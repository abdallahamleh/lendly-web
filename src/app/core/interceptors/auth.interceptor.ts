import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AppRoutes } from '../enums/routes.enum';
import { Auth } from '../services/auth';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(Auth);

  const isApiRequest = req.url.startsWith(environment.apiUrl);
  // Login and Google sign-in answer 401 for wrong credentials, so no redirect.
  // Match the path only, so a query string can't fake it.
  const path = req.url.split('?')[0];
  const isExpected401 = path.endsWith('/auth/login') || path.endsWith('/auth/google');
  const outgoingReq = isApiRequest ? req.clone({ withCredentials: true }) : req;

  return next(outgoingReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !isExpected401) {
        // Clear the session now so the nav bar and guards see it.
        auth.clearSession();
        const onLogin = router.url.split('?')[0] === `/${AppRoutes.Login}`;
        router.navigate(
          ['/', AppRoutes.Login],
          onLogin ? {} : { queryParams: { returnUrl: router.url } },
        );
      }
      return throwError(() => error);
    }),
  );
};
