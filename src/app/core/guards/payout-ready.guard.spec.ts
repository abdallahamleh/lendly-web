import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { payoutReadyGuard } from './payout-ready.guard';
import { Connect } from '../services/connect';
import type { ConnectStatus } from '../interfaces/connect.interface';

function run(): Observable<boolean | UrlTree> {
  return TestBed.runInInjectionContext(
    () => payoutReadyGuard({} as never, {} as never) as Observable<boolean | UrlTree>,
  );
}

describe('payoutReadyGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('allows access when payoutsEnabled is true', async () => {
    const connect = TestBed.inject(Connect);
    vi.spyOn(connect, 'getStatus').mockReturnValue(
      of({ hasAccount: true, payoutsEnabled: true } as ConnectStatus),
    );

    const result = await firstValueFrom(run());

    expect(result).toBe(true);
  });

  it('redirects to /connect when payoutsEnabled is false', async () => {
    const connect = TestBed.inject(Connect);
    vi.spyOn(connect, 'getStatus').mockReturnValue(
      of({ hasAccount: true, payoutsEnabled: false } as ConnectStatus),
    );
    const router = TestBed.inject(Router);

    const result = await firstValueFrom(run());

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/connect');
  });

  it('redirects to /connect (fails closed) when getStatus() errors', async () => {
    const connect = TestBed.inject(Connect);
    vi.spyOn(connect, 'getStatus').mockReturnValue(throwError(() => new Error('network error')));
    const router = TestBed.inject(Router);

    const result = await firstValueFrom(run());

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/connect');
  });
});
