import { AppRoutes } from '../enums/routes.enum';

/** Accepts only internal paths ("/x", not "//host"); anything else is null. */
export function safeReturnUrl(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null;
}

/** The safe returnUrl, else Home. */
export function returnUrlOrHome(value: string | null): string {
  return safeReturnUrl(value) ?? '/' + AppRoutes.Home;
}
