import { TestBed } from '@angular/core/testing';
import { routes } from './app.routes';
import { authGuard } from './core/guards/auth.guard';
import { AppRoutes } from './core/enums/routes.enum';

function guardsOf(path: string) {
  const route = routes.find((r) => r.path === path);
  if (!route) throw new Error(`no route ${path}`);
  return route.canActivate ?? [];
}

describe('routes', () => {
  it('the search page (home) is public', () => {
    expect(guardsOf(AppRoutes.Home)).not.toContain(authGuard);
  });

  it('item detail needs an account (authGuard sends a visitor to login with a returnUrl)', () => {
    expect(guardsOf(`${AppRoutes.Items}/:id`)).toContain(authGuard);
  });

  it('Terms & Privacy is public', () => {
    expect(guardsOf(AppRoutes.Terms)).toEqual([]);
  });

  it('every page route has a title ending in "· Lendly"', () => {
    const pages = routes.filter((r) => r.loadComponent);
    expect(pages.length).toBeGreaterThan(0);
    for (const route of pages) {
      expect(route.title, `route ${route.path}`).toMatch(/ · Lendly$/);
    }
  });

  it.each([
    [AppRoutes.Home, 'Search · Lendly'],
    [AppRoutes.MyBookings, 'My bookings · Lendly'],
    [AppRoutes.MyListings, 'My listings · Lendly'],
    [AppRoutes.Settings, 'Settings · Lendly'],
    [AppRoutes.Login, 'Log in · Lendly'],
  ])('%s is titled "%s"', (path, title) => {
    expect(routes.find((r) => r.path === path)?.title).toBe(title);
  });

  it('the landing page is the search page', () => {
    expect(routes.find((r) => r.path === '')?.redirectTo).toBe(AppRoutes.Home);
  });
});
