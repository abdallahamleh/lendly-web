import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { onboardedGuard } from './core/guards/onboarded.guard';
import { requireLenderGuard } from './core/guards/require-lender.guard';
import { payoutReadyGuard } from './core/guards/payout-ready.guard';
import { guestGuard } from './core/guards/guest.guard';
import { adminGuard } from './core/guards/admin.guard';
import { AppRoutes } from './core/enums/routes.enum';

export const routes: Routes = [
  {
    // Public: search is open to logged-out visitors; opening an item needs an account.
    path: AppRoutes.Home,
    title: 'Search · Lendly',
    loadComponent: () => import('./features/home/home-page/home-page').then((m) => m.HomePage),
    canActivate: [onboardedGuard],
  },
  {
    path: `${AppRoutes.Items}/new`,
    title: 'List a tool · Lendly',
    loadComponent: () =>
      import('./features/items/create-item-page/create-item-page').then((m) => m.CreateItemPage),
    canActivate: [authGuard, onboardedGuard, requireLenderGuard, payoutReadyGuard],
  },
  {
    path: `${AppRoutes.Items}/:id`,
    title: 'Listing · Lendly',
    loadComponent: () =>
      import('./features/items/item-detail-page/item-detail-page').then((m) => m.ItemDetailPage),
    canActivate: [authGuard, onboardedGuard],
  },
  {
    path: `${AppRoutes.Items}/:id/edit`,
    title: 'Edit listing · Lendly',
    loadComponent: () =>
      import('./features/items/edit-item-page/edit-item-page').then((m) => m.EditItemPage),
    canActivate: [authGuard, onboardedGuard, requireLenderGuard],
  },
  {
    path: AppRoutes.Onboarding,
    title: 'Welcome · Lendly',
    loadComponent: () =>
      import('./features/onboarding/onboarding-page/onboarding-page').then((m) => m.OnboardingPage),
    canActivate: [authGuard, onboardedGuard],
  },
  {
    path: AppRoutes.Login,
    title: 'Log in · Lendly',
    loadComponent: () => import('./features/auth/login-page/login-page').then((m) => m.LoginPage),
    canActivate: [guestGuard],
  },
  {
    path: AppRoutes.Register,
    title: 'Create account · Lendly',
    loadComponent: () =>
      import('./features/auth/register-page/register-page').then((m) => m.RegisterPage),
    canActivate: [guestGuard],
  },
  {
    path: AppRoutes.ForgotPassword,
    title: 'Forgot password · Lendly',
    loadComponent: () =>
      import('./features/auth/forgot-password-page/forgot-password-page').then(
        (m) => m.ForgotPasswordPage,
      ),
    canActivate: [guestGuard],
  },
  {
    path: AppRoutes.ResetPassword,
    title: 'Reset password · Lendly',
    loadComponent: () =>
      import('./features/auth/reset-password-page/reset-password-page').then(
        (m) => m.ResetPasswordPage,
      ),
    canActivate: [guestGuard],
  },
  {
    path: AppRoutes.VerifyEmail,
    title: 'Verify email · Lendly',
    loadComponent: () =>
      import('./features/auth/verify-email-page/verify-email-page').then((m) => m.VerifyEmailPage),
    // No guestGuard: verifying while logged in is the normal case.
  },
  {
    path: AppRoutes.MyListings,
    title: 'My listings · Lendly',
    loadComponent: () =>
      import('./features/items/my-listings-page/my-listings-page').then((m) => m.MyListingsPage),
    canActivate: [authGuard, onboardedGuard, requireLenderGuard],
  },
  {
    path: AppRoutes.MyBookings,
    title: 'My bookings · Lendly',
    loadComponent: () =>
      import('./features/bookings/my-bookings-page/my-bookings-page').then((m) => m.MyBookingsPage),
    canActivate: [authGuard, onboardedGuard],
  },
  {
    path: AppRoutes.Settings,
    title: 'Settings · Lendly',
    loadComponent: () =>
      import('./features/settings/settings-page/settings-page').then((m) => m.SettingsPage),
    canActivate: [authGuard, onboardedGuard],
  },
  {
    path: AppRoutes.Connect,
    title: 'Payouts · Lendly',
    loadComponent: () =>
      import('./features/connect/connect-page/connect-page').then((m) => m.ConnectPage),
    canActivate: [authGuard, onboardedGuard, requireLenderGuard],
  },
  {
    path: `${AppRoutes.Connect}/return`,
    title: 'Payouts · Lendly',
    loadComponent: () =>
      import('./features/connect/connect-return-page/connect-return-page').then(
        (m) => m.ConnectReturnPage,
      ),
    canActivate: [authGuard, onboardedGuard, requireLenderGuard],
  },
  {
    path: AppRoutes.Admin,
    title: 'Admin · Lendly',
    loadComponent: () => import('./features/admin/admin-page/admin-page').then((m) => m.AdminPage),
    canActivate: [authGuard, onboardedGuard, adminGuard],
  },
  {
    path: AppRoutes.Terms,
    title: 'Terms & Privacy · Lendly',
    loadComponent: () => import('./features/legal/terms-page/terms-page').then((m) => m.TermsPage),
  },
  { path: '', redirectTo: AppRoutes.Home, pathMatch: 'full' },
  { path: '**', redirectTo: AppRoutes.Home },
];
