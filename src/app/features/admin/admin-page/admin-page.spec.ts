import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { AdminPage } from './admin-page';
import { Admin } from '../../../core/services/admin';
import { Alert } from '../../../core/services/alert';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AdminAction } from '../../../core/enums/admin-action.enum';
import { BookingStatus } from '../../../core/enums/booking-status.enum';
import type { AdminBooking } from '../../../core/interfaces/admin.interface';

const flagged: AdminBooking = {
  id: 'b1',
  status: BookingStatus.Active,
  reason: 'reported_by_customer',
  message: 'Never got it',
  flaggedAt: '2026-10-03T10:00:00Z',
  itemTitle: 'Drill',
  lender: { name: 'Lena', email: 'lena@example.com' },
  customer: { name: 'Carl', email: 'carl@example.com' },
  paymentError: 'card declined',
  packetError: null,
  charged: true,
};

async function setup() {
  await TestBed.configureTestingModule({
    imports: [AdminPage],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  }).compileComponents();
  const service = TestBed.inject(Admin);
  vi.spyOn(service, 'flagged').mockReturnValue(of({ bookings: [flagged] }));
  const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
  const fixture = TestBed.createComponent(AdminPage);
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, component: fixture.componentInstance, service, alertSpy };
}

describe('AdminPage', () => {
  it('lists the reason, message, parties and errors of each flagged booking', async () => {
    const { fixture } = await setup();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Reported by the customer · Active');
    expect(text).toContain('Never got it');
    expect(text).toContain('lena@example.com');
    expect(text).toContain('carl@example.com');
    expect(text).toContain('Payment error: card declined');
  });

  it('shows the refund note after canceling a charged booking', async () => {
    const { component, service, alertSpy } = await setup();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
    vi.spyOn(service, 'resolve').mockReturnValue(
      of({ note: 'The rental fee was already captured: refund the charge manually in Stripe.' }),
    );

    component.resolve(flagged, AdminAction.Cancel);

    expect(service.resolve).toHaveBeenCalledWith('b1', AdminAction.Cancel);
    expect(alertSpy).toHaveBeenCalledWith(
      'The rental fee was already captured: refund the charge manually in Stripe.',
      AlertType.Warning,
    );
  });

  it('asks with a destructive confirmation for Cancel but not for Complete', async () => {
    const { component, service } = await setup();
    const askSpy = vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(false));
    vi.spyOn(service, 'resolve');

    component.resolve(flagged, AdminAction.Cancel);
    component.resolve(flagged, AdminAction.Complete);

    expect(askSpy.mock.calls[0][0].destructive).toBe(true);
    expect(askSpy.mock.calls[1][0].destructive).toBeFalsy();
  });

  it('does nothing when the confirmation is declined', async () => {
    const { component, service } = await setup();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(false));
    const spy = vi.spyOn(service, 'resolve');
    component.resolve(flagged, AdminAction.Complete);
    expect(spy).not.toHaveBeenCalled();
  });

  it('hides Complete and Cancel for a completed booking but keeps Clear', async () => {
    const { fixture, service } = await setup();
    vi.spyOn(service, 'flagged').mockReturnValue(
      of({ bookings: [{ ...flagged, status: BookingStatus.Completed }] }),
    );
    fixture.componentInstance.load();
    fixture.detectChanges();
    await fixture.whenStable();
    const labels = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.actions button'),
    ).map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Clear']);
  });

  it('shows only Clear and the release hint for a closed booking whose hold could not be released', async () => {
    const { fixture, service } = await setup();
    vi.spyOn(service, 'flagged').mockReturnValue(
      of({
        bookings: [
          { ...flagged, status: BookingStatus.Cancelled, reason: 'release_failed', charged: false },
        ],
      }),
    );
    fixture.componentInstance.load();
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const labels = Array.from(el.querySelectorAll('.actions button')).map((b) =>
      b.textContent?.trim(),
    );
    expect(labels).toEqual(['Clear']);
    expect(el.textContent).toContain("The card hold couldn't be released");
    expect(el.textContent).not.toContain('Not charged yet');
  });

  const STALE_CHARGED =
    "flags it again while it stays like this, so Clear won't stick. To close it, use Complete or Cancel.";
  const STALE_UNCHARGED =
    'Not charged yet: Clear retries the charge, but the next check (within a minute) flags it again while it stays like this. To close it, use Cancel, which releases the hold.';

  it.each([
    ['stale_active', BookingStatus.Active, true, STALE_CHARGED],
    ['stale_handed_over', BookingStatus.HandedOver, false, STALE_UNCHARGED],
    ['stale_returning', BookingStatus.Returning, true, STALE_CHARGED],
  ])(
    'explains that Clear is undone for a %s flag in one hint and keeps the Clear button',
    async (reason, status, charged, text) => {
      const { fixture, service } = await setup();
      vi.spyOn(service, 'flagged').mockReturnValue(
        of({ bookings: [{ ...flagged, reason, status, charged }] }),
      );
      fixture.componentInstance.load();
      fixture.detectChanges();
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      const hint = el.querySelector('#stale-hint-b1');
      expect(hint?.textContent?.replace(/\s+/g, ' ')).toContain(text);
      // Only one "Not charged yet" line on the card.
      expect(el.textContent?.split('Not charged yet').length).toBe(charged ? 1 : 2);
      const clear = el.querySelector('[aria-label="Clear flag on Drill"]');
      expect(clear).not.toBeNull();
      expect(clear?.getAttribute('aria-describedby')).toBe('stale-hint-b1');
    },
  );

  it('shows no stale hint for other flags', async () => {
    const { fixture } = await setup();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#stale-hint-b1')).toBeNull();
    expect(
      el.querySelector('[aria-label="Clear flag on Drill"]')?.hasAttribute('aria-describedby'),
    ).toBe(false);
  });

  it('shows readable reason and status labels, falling back to the raw code for an unknown reason', async () => {
    const { fixture, service } = await setup();
    vi.spyOn(service, 'flagged').mockReturnValue(
      of({
        bookings: [
          { ...flagged, id: 'b2', status: BookingStatus.Returning, reason: 'stale_returning' },
          { ...flagged, id: 'b3', reason: 'something_new' },
        ],
      }),
    );
    fixture.componentInstance.load();
    fixture.detectChanges();
    await fixture.whenStable();
    const reasons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.reason'),
    ).map((p) => p.textContent?.replace(/\s+/g, ' ').trim());
    expect(reasons[0]).toContain('Stuck in return · Returning');
    expect(reasons[1]).toContain('something_new · Active');
  });

  it('switches between the Flagged bookings and Users tabs', async () => {
    const { fixture, service } = await setup();
    vi.spyOn(service, 'listUsers').mockReturnValue(of({ users: [], total: 0 }));
    const el = fixture.nativeElement as HTMLElement;
    const tab = (label: string) =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('.tabs button')).find(
        (b) => b.textContent?.trim() === label,
      )!;

    expect(tab('Flagged bookings').getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('app-admin-users')).toBeNull();

    tab('Users').click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(tab('Users').getAttribute('aria-pressed')).toBe('true');
    expect(tab('Flagged bookings').getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelector('app-admin-users')).not.toBeNull();
    expect(el.querySelector('.admin-booking')).toBeNull();
  });
});
