import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { adminGuard } from './admin.guard';
import { Auth } from '../services/auth';
import { AuthProvider } from '../enums/auth-provider.enum';
import type { User } from '../interfaces/user.interface';

const baseUser: User = {
  id: '1',
  email: 'a@b.com',
  name: 'Anna',
  emailVerified: true,
  isLender: false,
  phoneNumber: '+420123456789',
  isOnboarded: true,
  authProvider: AuthProvider.Local,
  packetaDefaultPickupPointId: null,
  packetaDefaultPickupPointName: null,
  isAdmin: false,
};

describe('adminGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('lets the admin through', () => {
    vi.spyOn(TestBed.inject(Auth), 'currentUser').mockReturnValue({ ...baseUser, isAdmin: true });
    expect(TestBed.runInInjectionContext(() => adminGuard({} as never, {} as never))).toBe(true);
  });

  it('sends anyone else Home (typing /admin directly)', () => {
    vi.spyOn(TestBed.inject(Auth), 'currentUser').mockReturnValue(baseUser);
    const result = TestBed.runInInjectionContext(() => adminGuard({} as never, {} as never));
    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/home');
  });
});
