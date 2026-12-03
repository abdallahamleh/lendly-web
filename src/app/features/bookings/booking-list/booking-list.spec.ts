import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { BookingList } from './booking-list';
import { BookingFilterTab } from '../../../core/enums/booking-filter-tab.enum';
import { BookingRole } from '../../../core/enums/booking-role.enum';
import { BookingStatus } from '../../../core/enums/booking-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import type { BookingListState, PublicBooking } from '../../../core/interfaces/booking.interface';

describe('BookingList', () => {
  const baseBooking: PublicBooking = {
    id: 'b1',
    status: BookingStatus.Pending,
    rentalDays: 3,
    dueAt: null,
    closeReason: null,
    needsAttention: false,
    problemReported: false,
    overdue: false,
    deadline: null,
    handoverPendingBy: null,
    handoverPendingUntil: null,
    packetaCustomerPickupPointId: null,
    packetaCustomerPickupPointName: null,
    packetaDropoffBarcode: null,
    packetaReturnBarcode: null,
    canDownloadDropoffLabel: false,
    canDownloadReturnLabel: false,
    parcelSimulation: null,
    review: null,
    canReview: false,
    item: {
      id: 'i1',
      title: 'Drill',
      pricePerDayCzk: 100,
      photoUrl: null,
      handoverMethod: ItemHandoverMethod.OversizedHazmat,
    },
    counterparty: { id: 'u1', name: 'Anna', email: null, phoneNumber: null },
    rentalFeeCzk: 300,
    lenderPayoutCzk: 270,
    preferredPickupDate: null,
    pickupAddress: null,
  };

  function make(extra: Partial<PublicBooking> = {}): PublicBooking {
    return { ...baseBooking, ...extra };
  }

  function loaded(bookings: PublicBooking[]): BookingListState {
    return { bookings, loading: false, error: false };
  }

  async function setup({
    role = BookingRole.Customer,
    state = loaded([baseBooking]),
    focusId = null,
  }: { role?: BookingRole; state?: BookingListState; focusId?: string | null } = {}) {
    await TestBed.configureTestingModule({
      imports: [BookingList],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(BookingList);
    fixture.componentRef.setInput('role', role);
    fixture.componentRef.setInput('state', state);
    fixture.componentRef.setInput('focusId', focusId);
    const reloads: (string | null)[] = [];
    fixture.componentInstance.reload.subscribe((id) => reloads.push(id));
    fixture.detectChanges();
    await fixture.whenStable();

    const update = (next: { state?: BookingListState; focusId?: string | null }) => {
      if (next.state) fixture.componentRef.setInput('state', next.state);
      if (next.focusId !== undefined) fixture.componentRef.setInput('focusId', next.focusId);
      fixture.detectChanges();
    };
    return { fixture, component: fixture.componentInstance, reloads, update };
  }

  const pending = make({ id: 'pe1', status: BookingStatus.Pending });
  const awaiting = make({ id: 'up1', status: BookingStatus.AwaitingPayment });
  const paid = make({ id: 'up2', status: BookingStatus.Paid });
  const handedOver = make({ id: 'up3', status: BookingStatus.HandedOver });
  const active = make({ id: 'ac1', status: BookingStatus.Active });
  const returning = make({ id: 'ac2', status: BookingStatus.Returning });
  const completed = make({ id: 'pa1', status: BookingStatus.Completed });
  const rejected = make({ id: 'pa2', status: BookingStatus.Rejected });
  const cancelled = make({ id: 'pa3', status: BookingStatus.Cancelled });
  const everything = [
    pending,
    awaiting,
    paid,
    handedOver,
    active,
    returning,
    completed,
    rejected,
    cancelled,
  ];

  describe.each([BookingRole.Customer, BookingRole.Lender])('as %s', (role) => {
    it('shows human-readable tab labels', async () => {
      const { fixture } = await setup({ role });
      const labels = Array.from<HTMLElement>(
        fixture.nativeElement.querySelectorAll('.tabs button'),
      ).map((el) => el.textContent?.trim());
      expect(labels).toEqual(['Pending', 'Upcoming', 'Active', 'Past']);
    });

    it('renders one BookingCard per booking in the tab', async () => {
      const { fixture } = await setup({ role });
      expect(fixture.nativeElement.querySelectorAll('app-booking-card').length).toBe(1);
    });

    it.each([
      [BookingFilterTab.Pending, ['pe1']],
      [BookingFilterTab.Upcoming, ['up1', 'up2', 'up3']],
      [BookingFilterTab.Active, ['ac1', 'ac2']],
      [BookingFilterTab.Past, ['pa1', 'pa2', 'pa3']],
    ])('the %s tab shows its status group', async (tab, ids) => {
      const { component } = await setup({ role, state: loaded(everything) });
      component.selectTab(tab);
      expect(component.bookings().map((b) => b.id)).toEqual(ids);
    });

    describe('opening tab', () => {
      it('opens on the first tab that has bookings', async () => {
        const { component } = await setup({ role, state: loaded([completed, active]) });
        expect(component.activeTab()).toBe(BookingFilterTab.Active);
        expect(component.bookings()).toEqual([active]);
      });

      it('opens on Pending when no tab has bookings', async () => {
        const { component } = await setup({ role, state: loaded([]) });
        expect(component.activeTab()).toBe(BookingFilterTab.Pending);
      });

      it('picks the first non-empty tab once the first load arrives', async () => {
        const { component, update } = await setup({
          role,
          state: { bookings: null, loading: true, error: false },
        });
        update({ state: loaded([completed]) });
        expect(component.activeTab()).toBe(BookingFilterTab.Past);
      });

      it("opens on the followed booking's tab when it's in this list", async () => {
        const { component } = await setup({
          role,
          state: loaded([pending, active]),
          focusId: 'ac1',
        });
        expect(component.activeTab()).toBe(BookingFilterTab.Active);
      });

      it('ignores a followed booking that is not in this list', async () => {
        const { component } = await setup({
          role,
          state: loaded([completed]),
          focusId: 'elsewhere',
        });
        expect(component.activeTab()).toBe(BookingFilterTab.Past);
      });
    });

    describe('after a reload', () => {
      it('follows the booking to its new tab', async () => {
        const { component, update } = await setup({ role, state: loaded([pending]) });
        update({
          state: loaded([make({ id: 'pe1', status: BookingStatus.AwaitingPayment })]),
          focusId: 'pe1',
        });
        expect(component.activeTab()).toBe(BookingFilterTab.Upcoming);
      });

      it('keeps the tab the user picked when nothing is followed', async () => {
        const { component, update } = await setup({ role, state: loaded([pending, completed]) });
        component.selectTab(BookingFilterTab.Past);
        update({ state: loaded([pending, completed]), focusId: null });
        expect(component.activeTab()).toBe(BookingFilterTab.Past);
      });
    });

    it('asks for a reload of the acted-on booking, or null', async () => {
      const { fixture, reloads } = await setup({ role });
      const card = fixture.debugElement.query((de) => de.name === 'app-booking-card');
      card.triggerEventHandler('actionCompleted', make({ id: 'b9' }));
      card.triggerEventHandler('actionCompleted', null);
      expect(reloads).toEqual(['b9', null]);
    });

    it('shows the load error with a Retry that asks for a reload', async () => {
      const { fixture, reloads } = await setup({
        role,
        state: { bookings: [], loading: false, error: true },
      });
      expect(fixture.nativeElement.textContent).toContain(
        role === BookingRole.Lender
          ? 'Could not load bookings for your listings. Please try again.'
          : 'Could not load your bookings. Please try again.',
      );
      expect(fixture.nativeElement.textContent).not.toContain('No bookings');
      const retry = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('button'),
      ).find((b) => b.textContent?.trim() === 'Retry');
      retry!.click();
      expect(reloads).toEqual([null]);
    });

    it('shows a loading indicator instead of the empty-state text while loading', async () => {
      const { fixture, update } = await setup({
        role,
        state: { bookings: null, loading: true, error: false },
      });
      expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('No bookings');

      update({ state: loaded([]) });
      expect(fixture.nativeElement.querySelector('mat-progress-bar')).toBeNull();
      expect(fixture.nativeElement.textContent).toContain(
        role === BookingRole.Lender ? 'No bookings for your listings here.' : 'No bookings here.',
      );
    });
  });
});
