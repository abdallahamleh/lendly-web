import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, ActivatedRoute, Router } from '@angular/router';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerInput } from '@angular/material/datepicker';
import { By } from '@angular/platform-browser';
import { of, Subject, throwError } from 'rxjs';
import { ItemDetailPage } from './item-detail-page';
import { Item } from '../../../core/services/item';
import { Booking } from '../../../core/services/booking';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import { ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import type { ItemDetail } from '../../../core/interfaces/item.interface';
import type { User } from '../../../core/interfaces/user.interface';

describe('ItemDetailPage', () => {
  const mockDetail: ItemDetail = {
    id: '1',
    lenderId: 'lender-1',
    title: 'Drill',
    description: 'A drill',
    category: ItemCategory.PowerTools,
    pricePerDayCzk: 100,
    status: ItemStatus.Available,
    handoverMethod: ItemHandoverMethod.BoxFitting,
    location: 'Brno-střed',
    photos: [{ id: 'p1', url: 'https://example.com/photo.jpg' }],
    availability: ItemAvailability.Available,
    dueAt: null,
    rating: { average: null, count: 0 },
    reviews: [],
    pickupAddress: null,
  };

  const baseUser: User = {
    id: 'someone-else',
    email: 'someone@example.com',
    name: 'Someone Else',
    emailVerified: true,
    isLender: false,
    phoneNumber: null,
    isOnboarded: true,
    authProvider: AuthProvider.Local,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  function activatedRouteStub() {
    return { snapshot: { paramMap: { get: () => '1' } } };
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  async function setup(getByIdResult = of({ item: mockDetail })) {
    await TestBed.configureTestingModule({
      imports: [ItemDetailPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNativeDateAdapter(),
        { provide: ActivatedRoute, useValue: activatedRouteStub() },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ItemDetailPage);
    const itemService = TestBed.inject(Item);
    vi.spyOn(itemService, 'getById').mockReturnValue(getByIdResult);
    fixture.detectChanges();
    await fixture.whenStable();

    return { fixture, component: fixture.componentInstance, itemService };
  }

  // Like setup(), but the Auth spies go on before TestBed.createComponent(): isOwner is
  // computed from Auth when the component is created.
  async function setupWithAuth(
    currentUser: Partial<User> | null,
    {
      getByIdResult = of({ item: mockDetail }),
    }: {
      getByIdResult?: ReturnType<typeof Item.prototype.getById>;
    } = {},
  ) {
    await TestBed.configureTestingModule({
      imports: [ItemDetailPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNativeDateAdapter(),
        { provide: ActivatedRoute, useValue: activatedRouteStub() },
      ],
    }).compileComponents();

    const user: User | null = currentUser === null ? null : { ...baseUser, ...currentUser };
    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(user);
    vi.spyOn(auth, 'isAuthenticated').mockReturnValue(currentUser !== null);

    const itemService = TestBed.inject(Item);
    vi.spyOn(itemService, 'getById').mockReturnValue(getByIdResult);

    const bookingService = TestBed.inject(Booking);
    const alert = TestBed.inject(Alert);
    const alertSpy = vi.spyOn(alert, 'show');
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ItemDetailPage);
    fixture.detectChanges();
    await fixture.whenStable();

    return {
      fixture,
      component: fixture.componentInstance,
      itemService,
      bookingService,
      alertSpy,
      router,
      navigateSpy,
    };
  }

  it('fetches the item by the route id param on init', async () => {
    const { itemService } = await setup();
    expect(itemService.getById).toHaveBeenCalledWith('1');
  });

  it('populates the item from the response', async () => {
    const { component } = await setup();
    expect(component.item()).toEqual(mockDetail);
  });

  describe('Reviews', () => {
    const text = (fixture: { nativeElement: HTMLElement }, selector: string) =>
      Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll(selector)).map(
        (node) => node.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      );
    const reviewed: ItemDetail = {
      ...mockDetail,
      rating: { average: 4.5, count: 12 },
      reviews: [
        {
          rating: 5,
          comment: 'Great drill',
          authorFirstName: 'Eva',
          createdAt: '2026-10-09T10:00:00Z',
        },
        { rating: 4, comment: null, authorFirstName: null, createdAt: '2026-09-02T10:00:00Z' },
      ],
    };

    it('shows the summary "★ 4.5 · 12 reviews" under the description', async () => {
      const { fixture } = await setup(of({ item: reviewed }));
      expect(text(fixture, '.rating-summary')).toEqual(['★ 4.5 · 12 reviews']);
      expect(
        fixture.nativeElement
          .querySelector('.rating-summary [role="img"]')
          ?.getAttribute('aria-label'),
      ).toBe('Rated 4.5 out of 5, 12 reviews');
    });

    it('says "1 review" for a single review', async () => {
      const { fixture } = await setup(
        of({
          item: { ...reviewed, rating: { average: 5, count: 1 }, reviews: [reviewed.reviews[0]] },
        }),
      );
      expect(text(fixture, '.rating-summary')).toEqual(['★ 5.0 · 1 review']);
    });

    it('lists each review with the first name (or "A customer"), month, stars and comment', async () => {
      const { fixture } = await setup(of({ item: reviewed }));
      expect(text(fixture, '.review-meta')).toEqual([
        'Eva · October 2026',
        'A customer · September 2026',
      ]);
      expect(
        Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.review [role="img"]')).map(
          (s) => s.getAttribute('aria-label'),
        ),
      ).toEqual(['5 out of 5 stars', '4 out of 5 stars']);
      expect(text(fixture, '.review-comment')).toEqual(['Great drill']);
    });

    it('shows "No reviews yet" and no list when there are none', async () => {
      const { fixture } = await setup();
      expect(text(fixture, '.rating-summary')).toEqual(['No reviews yet']);
      expect(fixture.nativeElement.querySelector('.reviews-card')).toBeNull();
    });
  });

  const retryButton = (fixture: { nativeElement: HTMLElement }) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Retry',
    );

  it('shows "could not be found" without a Retry button on a 404', async () => {
    const { fixture, component } = await setup(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    expect(component.loadErrorMessage()).toBe('This listing could not be found.');
    expect(fixture.nativeElement.textContent).toContain('Back to search');
    expect(retryButton(fixture)).toBeUndefined();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('Listing not available');
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      'could not be found',
    );
  });

  it('shows a labeled progress bar while the listing loads', async () => {
    const { fixture } = await setup(new Subject());
    const bar = fixture.nativeElement.querySelector('mat-progress-bar');
    expect(bar?.getAttribute('aria-label')).toBe('Loading listing');
  });

  it('names each photo with the title and its position', async () => {
    const { fixture } = await setup();
    const img = fixture.nativeElement.querySelector('.photo-strip img');
    expect(img?.getAttribute('alt')).toBe('Drill, photo 1 of 1');
  });

  it('makes the scrolling photo strip a labeled region reachable by keyboard', async () => {
    const { fixture } = await setup();
    const strip = fixture.nativeElement.querySelector('.photo-strip');
    expect(strip?.getAttribute('tabindex')).toBe('0');
    expect(strip?.getAttribute('role')).toBe('region');
    expect(strip?.getAttribute('aria-label')).toBe('Photos of Drill');
  });

  it('shows a load error with Retry and Back to search on any other failure, and Retry reloads', async () => {
    const { fixture, component, itemService } = await setup(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    expect(component.loadErrorMessage()).toBe('Could not load this listing. Please try again.');
    expect(fixture.nativeElement.textContent).toContain('Back to search');

    vi.mocked(itemService.getById).mockReturnValue(of({ item: mockDetail }));
    retryButton(fixture)!.click();
    fixture.detectChanges();

    expect(itemService.getById).toHaveBeenCalledTimes(2);
    expect(component.loadErrorMessage()).toBeNull();
    expect(component.item()).toEqual(mockDetail);
  });

  describe('Owner view', () => {
    it('shows "This is your listing" with an Edit link for the owner', async () => {
      const { fixture } = await setupWithAuth({ id: 'lender-1' });

      const note = fixture.nativeElement.querySelector('.owner-note');
      expect(note.textContent).toContain('This is your listing');
      expect(note.querySelector('a').getAttribute('href')).toBe('/items/1/edit');
    });

    it('hides the Edit link for the owner of a retired item', async () => {
      const retired = { ...mockDetail, status: ItemStatus.Retired };
      const { fixture } = await setupWithAuth(
        { id: 'lender-1' },
        { getByIdResult: of({ item: retired }) },
      );

      const note = fixture.nativeElement.querySelector('.owner-note');
      expect(note.textContent).toContain('This is your listing');
      expect(note.querySelector('a')).toBeNull();
    });

    it('does not show the owner note for a non-owner', async () => {
      const { fixture } = await setupWithAuth({ id: 'someone-else' });

      expect(fixture.nativeElement.querySelector('.owner-note')).toBeNull();
    });
  });

  describe('Request to Book', () => {
    it('is hidden for the item owner', async () => {
      const { fixture } = await setupWithAuth({ id: 'lender-1' });
      expect(fixture.nativeElement.querySelector('.booking-request-card')).toBeNull();
    });

    it('is shown for an authenticated non-owner', async () => {
      const { fixture } = await setupWithAuth({ id: 'someone-else' });
      expect(fixture.nativeElement.querySelector('.booking-request-card')).not.toBeNull();
    });
  });

  describe('minDays (computed from price)', () => {
    it('is 1 when the daily price already clears the minimum booking total', async () => {
      const { component } = await setupWithAuth(
        { id: 'someone-else' },
        { getByIdResult: of({ item: { ...mockDetail, pricePerDayCzk: 100 } }) },
      );
      expect(component.minDays()).toBe(1);
    });

    it('rounds up to the fewest days that clear the minimum booking total for a cheaper item', async () => {
      const { fixture, component } = await setupWithAuth(
        { id: 'someone-else' },
        { getByIdResult: of({ item: { ...mockDetail, pricePerDayCzk: 30 } }) },
      );
      expect(component.minDays()).toBe(4); // ceil(100 / 30)

      const daysInput: HTMLInputElement = fixture.nativeElement.querySelector(
        'input[formcontrolname="days"]',
      );
      expect(daysInput.min).toBe('4');
      expect(component.bookingForm.controls.days.value).toBe(4);
    });
  });

  describe('Out availability', () => {
    it('shows "Out — due back <dueAt>" and hides the form when the item is out with a due date', async () => {
      const outDetail: ItemDetail = {
        ...mockDetail,
        availability: ItemAvailability.Out,
        dueAt: '2026-09-25T20:26:30.000Z',
      };
      const { fixture } = await setupWithAuth(
        { id: 'someone-else' },
        { getByIdResult: of({ item: outDetail }) },
      );

      const note = fixture.nativeElement.querySelector('.booking-request-card .out-note');
      expect(note.textContent).toContain('Out — due back 25 Sep 2026, 22:26');
      expect(fixture.nativeElement.querySelector('.booking-request-card form')).toBeNull();
    });

    it('shows just "Out" when there is no due date', async () => {
      const outDetail: ItemDetail = {
        ...mockDetail,
        availability: ItemAvailability.Out,
        dueAt: null,
      };
      const { fixture } = await setupWithAuth(
        { id: 'someone-else' },
        { getByIdResult: of({ item: outDetail }) },
      );

      const note = fixture.nativeElement.querySelector('.booking-request-card .out-note');
      expect(note.textContent.trim()).toBe('Out');
    });

    it('shows no badge and the form for an available item', async () => {
      const { fixture } = await setupWithAuth({ id: 'someone-else' });

      expect(fixture.nativeElement.querySelector('.booking-request-card .out-note')).toBeNull();
      expect(fixture.nativeElement.querySelector('.booking-request-card form')).not.toBeNull();
    });

    it('does not call Booking.request() when submitBooking() is invoked on an out item', async () => {
      const outDetail: ItemDetail = {
        ...mockDetail,
        availability: ItemAvailability.Out,
        dueAt: null,
      };
      const { component, bookingService } = await setupWithAuth(
        { id: 'someone-else' },
        { getByIdResult: of({ item: outDetail }) },
      );
      const spy = vi.spyOn(bookingService, 'request');

      component.submitBooking();

      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('price breakdown', () => {
    it('shows "N × P Kč = T Kč", updating as days change', async () => {
      const { fixture, component } = await setupWithAuth({ id: 'someone-else' });

      expect(fixture.nativeElement.querySelector('.live-total').textContent).toContain(
        '1 × 100 Kč = 100 Kč',
      );

      component.bookingForm.controls.days.setValue(3);
      fixture.detectChanges();

      expect(component.quote()).toEqual({ days: 3, rentalFeeCzk: 300 });
      const text = fixture.nativeElement.textContent;
      expect(text).toContain('3 × 100 Kč = 300 Kč');
      expect(text).not.toContain('Lendly service fee');
    });

    it('hides the total and disables submit for an out-of-range days value', async () => {
      const { fixture, component } = await setupWithAuth({ id: 'someone-else' });

      component.bookingForm.controls.days.setValue(15);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.live-total').textContent).not.toContain('=');
      expect(fixture.nativeElement.querySelector('button[type="submit"]').disabled).toBe(true);
    });

    it('shows no total for an invalid days value (fractional or out of range)', async () => {
      const { fixture, component } = await setupWithAuth({ id: 'someone-else' });

      for (const days of [1.5, 15]) {
        component.bookingForm.controls.days.setValue(days);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.live-total').textContent.trim()).toBe('');
      }
    });

    it('shows the no-payment-now copy', async () => {
      const { fixture } = await setupWithAuth({ id: 'someone-else' });
      expect(fixture.nativeElement.textContent).toContain(
        "No payment now — you'll pay after the lender accepts (they have 24 h).",
      );
    });
  });

  describe('submitting the request', () => {
    it('sends the item id, days and pickup point, then shows a success alert and navigates to my-bookings', async () => {
      const { component, bookingService, alertSpy, navigateSpy } = await setupWithAuth({
        id: 'someone-else',
      });
      vi.spyOn(bookingService, 'request').mockReturnValue(
        of({ booking: { id: 'booking-1' } as never }),
      );
      component.bookingForm.controls.days.setValue(3);
      component.packetaPickupPointId.set('9001');
      component.packetaPickupPointName.set('Brno, Z-BOX Main Square');

      component.submitBooking();

      expect(bookingService.request).toHaveBeenCalledWith(
        '1',
        3,
        '9001',
        'Brno, Z-BOX Main Square',
        undefined,
      );
      expect(alertSpy).toHaveBeenCalledWith(
        "Request sent — you'll be notified once the lender responds.",
        AlertType.Success,
      );
      expect(navigateSpy).toHaveBeenCalledWith(['/', 'my-bookings'], {
        queryParams: { booking: 'booking-1' },
      });
    });

    it('does not call Booking.request() when a box_fitting item has no pickup point chosen', async () => {
      const { component, bookingService } = await setupWithAuth({ id: 'someone-else' });
      const spy = vi.spyOn(bookingService, 'request');

      component.submitBooking();

      expect(spy).not.toHaveBeenCalled();
    });

    it('oversized_hazmat item: shows no picker and is not gated by a pickup point', async () => {
      const oversizedDetail: ItemDetail = {
        ...mockDetail,
        handoverMethod: ItemHandoverMethod.OversizedHazmat,
      };
      const { fixture, component, bookingService } = await setupWithAuth(
        { id: 'someone-else' },
        { getByIdResult: of({ item: oversizedDetail }) },
      );
      expect(fixture.nativeElement.querySelector('app-packeta-picker')).toBeNull();
      vi.spyOn(bookingService, 'request').mockReturnValue(
        of({ booking: { id: 'booking-1' } as never }),
      );

      component.submitBooking();

      expect(bookingService.request).toHaveBeenCalledWith('1', 1, undefined, undefined, undefined);
    });

    it('shows the unverified-email hint for a 403 with error.code email_not_verified', async () => {
      const { component, bookingService, alertSpy } = await setupWithAuth({ id: 'someone-else' });
      vi.spyOn(bookingService, 'request').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 403,
              error: { error: 'Email verification required', code: ApiErrorCode.EmailNotVerified },
            }),
        ),
      );
      component.packetaPickupPointId.set('9001');

      component.submitBooking();

      expect(alertSpy).toHaveBeenCalledWith(
        'Verify your email address before booking — check your inbox or resend it from Settings.',
        AlertType.Error,
      );
    });

    it("shows the backend's message for a 409 item_unavailable", async () => {
      const { component, bookingService, alertSpy } = await setupWithAuth({ id: 'someone-else' });
      vi.spyOn(bookingService, 'request').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { error: 'This item is currently out', code: 'x' },
            }),
        ),
      );
      component.packetaPickupPointId.set('9001');

      component.submitBooking();

      expect(alertSpy).toHaveBeenCalledWith('This item is currently out', AlertType.Error);
    });

    it("shows the backend's message for a 409 too_many_unpaid", async () => {
      const { component, bookingService, alertSpy } = await setupWithAuth({ id: 'someone-else' });
      vi.spyOn(bookingService, 'request').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: {
                error:
                  'You have too many unpaid requests. Pay or let one expire before requesting another.',
                code: 'x',
              },
            }),
        ),
      );
      component.packetaPickupPointId.set('9001');

      component.submitBooking();

      expect(alertSpy).toHaveBeenCalledWith(
        'You have too many unpaid requests. Pay or let one expire before requesting another.',
        AlertType.Error,
      );
    });

    it('shows the generic error message for any other failure', async () => {
      const { component, bookingService, alertSpy } = await setupWithAuth({ id: 'someone-else' });
      vi.spyOn(bookingService, 'request').mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500, error: {} })),
      );
      component.packetaPickupPointId.set('9001');

      component.submitBooking();

      expect(alertSpy).toHaveBeenCalledWith(
        'Could not request this booking. Please try again.',
        AlertType.Error,
      );
    });
  });

  describe('item page fixes', () => {
    it('shows no "available" status line', async () => {
      const { fixture } = await setupWithAuth({ id: 'someone-else' });
      expect(fixture.nativeElement.querySelector('mat-card-content .status')).toBeNull();
      expect(fixture.nativeElement.textContent.toLowerCase()).not.toContain('available');
    });

    it('shows "Enter at least N days" as soon as a too-small value is typed, before blur', async () => {
      const { fixture } = await setupWithAuth(
        { id: 'someone-else' },
        { getByIdResult: of({ item: { ...mockDetail, pricePerDayCzk: 30 } }) },
      );
      const input: HTMLInputElement = fixture.nativeElement.querySelector(
        'input[formcontrolname="days"]',
      );

      input.value = '2';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      await fixture.whenStable();

      const error = fixture.nativeElement.querySelector('mat-error');
      expect(error?.textContent).toContain('Enter at least 4 days for this item.');
    });
  });

  describe('preferred pickup day', () => {
    const inPersonDetail: ItemDetail = {
      ...mockDetail,
      handoverMethod: ItemHandoverMethod.OversizedHazmat,
    };

    async function setupInPerson() {
      // Only Date is faked, so the zoneless change detection keeps its real timers.
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 10, 1, 23, 30));
      const result = await setupWithAuth(
        { id: 'someone-else' },
        { getByIdResult: of({ item: inPersonDetail }) },
      );
      vi.spyOn(result.bookingService, 'request').mockReturnValue(
        of({ booking: { id: 'booking-1' } as never }),
      );
      return result;
    }

    const dateInput = (fixture: { nativeElement: HTMLElement }): HTMLInputElement | null =>
      fixture.nativeElement.querySelector(
        '.booking-request-card input[formControlName="preferredPickupDate"]',
      );

    it('renders a datepicker limited to 2–4 days ahead', async () => {
      const { fixture } = await setupInPerson();
      const input = dateInput(fixture);
      expect(input).not.toBeNull();
      expect(fixture.nativeElement.querySelector('mat-datepicker-toggle')).not.toBeNull();
      // On the directive, not the `min` attribute: the native adapter writes that one in UTC.
      const picker = fixture.debugElement
        .query(By.directive(MatDatepickerInput))
        .injector.get(MatDatepickerInput<Date>);
      expect(picker.min).toEqual(new Date(2026, 10, 3));
      expect(picker.max).toEqual(new Date(2026, 10, 5));
    });

    async function typeDate(
      fixture: {
        nativeElement: HTMLElement;
        whenStable: () => Promise<unknown>;
        detectChanges: () => void;
      },
      text: string,
    ) {
      const input = dateInput(fixture)!;
      input.value = text;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
      await fixture.whenStable();
    }

    const errorText = (fixture: { nativeElement: HTMLElement }): string | undefined =>
      fixture.nativeElement.querySelector('.pickup-day mat-error')?.textContent?.trim();

    it('reads a typed date as DD/MM/YYYY and shows the format hint', async () => {
      const { fixture, component } = await setupInPerson();
      expect(fixture.nativeElement.querySelector('.pickup-day mat-hint')?.textContent?.trim()).toBe(
        'DD/MM/YYYY',
      );

      await typeDate(fixture, '04/11/2026');

      expect(component.bookingForm.controls.preferredPickupDate.value).toEqual(
        new Date(2026, 10, 4),
      );
      expect(component.bookingForm.controls.preferredPickupDate.valid).toBe(true);
      expect(errorText(fixture)).toBeUndefined();
    });

    it('shows a format error for text it cannot read', async () => {
      const { fixture, component } = await setupInPerson();
      await typeDate(fixture, 'next friday');
      expect(
        component.bookingForm.controls.preferredPickupDate.hasError('matDatepickerParse'),
      ).toBe(true);
      expect(errorText(fixture)).toBe('Enter the date as DD/MM/YYYY.');
    });

    it('shows a range error for a day outside 2–4 days ahead', async () => {
      const { fixture } = await setupInPerson();
      await typeDate(fixture, '10/11/2026');
      expect(errorText(fixture)).toBe('Choose a day 2 to 4 days from today.');
    });

    it('shows the checkbox and the note with the exact copy', async () => {
      const { fixture } = await setupInPerson();
      const card: HTMLElement = fixture.nativeElement.querySelector('.booking-request-card');
      expect(card.querySelector('mat-checkbox')?.textContent?.trim()).toBe(
        "I'll agree the pickup day with the lender over text",
      );
      expect(card.querySelector('.pickup-day-note')?.textContent?.trim()).toBe(
        'A preference only — you can change it with the lender. The handover must happen within 5 days of payment.',
      );
    });

    it('ticking the checkbox clears and disables the picker; unticking re-enables it empty', async () => {
      const { fixture, component } = await setupInPerson();
      const date = component.bookingForm.controls.preferredPickupDate;
      date.setValue(new Date(2026, 10, 4));

      const checkbox: HTMLInputElement = fixture.nativeElement.querySelector('mat-checkbox input');
      checkbox.click();
      await fixture.whenStable();
      expect(component.bookingForm.controls.agreeOverText.value).toBe(true);
      expect(date.value).toBeNull();
      expect(date.disabled).toBe(true);
      expect(dateInput(fixture)?.disabled).toBe(true);

      checkbox.click();
      await fixture.whenStable();
      expect(date.enabled).toBe(true);
      expect(date.value).toBeNull();
    });

    it('sends the chosen day as YYYY-MM-DD from the local date', async () => {
      const { component, bookingService } = await setupInPerson();
      component.bookingForm.controls.preferredPickupDate.setValue(new Date(2026, 10, 4));

      component.submitBooking();

      expect(bookingService.request).toHaveBeenCalledWith(
        '1',
        1,
        undefined,
        undefined,
        '2026-11-04',
      );
    });

    it('sends no date when the checkbox is ticked', async () => {
      const { component, bookingService } = await setupInPerson();
      component.bookingForm.controls.preferredPickupDate.setValue(new Date(2026, 10, 4));
      component.bookingForm.controls.agreeOverText.setValue(true);

      component.submitBooking();

      expect(bookingService.request).toHaveBeenCalledWith('1', 1, undefined, undefined, undefined);
    });

    it('sends no date when neither is chosen', async () => {
      const { component, bookingService } = await setupInPerson();

      component.submitBooking();

      expect(bookingService.request).toHaveBeenCalledWith('1', 1, undefined, undefined, undefined);
    });

    it('a Z-BOX listing shows no picker, no checkbox and sends no date', async () => {
      const { fixture, component, bookingService } = await setupWithAuth({ id: 'someone-else' });
      expect(dateInput(fixture)).toBeNull();
      expect(fixture.nativeElement.querySelector('mat-checkbox')).toBeNull();

      vi.spyOn(bookingService, 'request').mockReturnValue(
        of({ booking: { id: 'booking-1' } as never }),
      );
      component.packetaPickupPointId.set('9001');
      component.bookingForm.controls.preferredPickupDate.setValue(new Date(2026, 10, 4));
      component.submitBooking();

      expect(bookingService.request).toHaveBeenCalledWith('1', 1, '9001', undefined, undefined);
    });
  });
});
