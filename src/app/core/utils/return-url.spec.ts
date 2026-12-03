import { AppRoutes } from '../enums/routes.enum';
import { returnUrlOrHome, safeReturnUrl } from './return-url';

describe('safeReturnUrl', () => {
  it('accepts an internal path', () => {
    expect(safeReturnUrl('/items/42')).toBe('/items/42');
  });

  it('rejects null, empty, relative, protocol-relative and absolute urls', () => {
    expect(safeReturnUrl(null)).toBeNull();
    expect(safeReturnUrl('')).toBeNull();
    expect(safeReturnUrl('items/42')).toBeNull();
    expect(safeReturnUrl('//evil.com')).toBeNull();
    expect(safeReturnUrl('https://evil.com')).toBeNull();
  });
});

describe('returnUrlOrHome', () => {
  it('returns a safe returnUrl, else Home', () => {
    expect(returnUrlOrHome('/items/42')).toBe('/items/42');
    expect(returnUrlOrHome('//evil.com')).toBe('/' + AppRoutes.Home);
    expect(returnUrlOrHome(null)).toBe('/' + AppRoutes.Home);
  });
});
