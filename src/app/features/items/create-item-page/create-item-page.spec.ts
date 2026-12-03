import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CreateItemPage } from './create-item-page';
import { Item } from '../../../core/services/item';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import { ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import { ListingForm } from '../listing-form/listing-form';
import type { CreateItemBody, ItemDetail } from '../../../core/interfaces/item.interface';
import type { User } from '../../../core/interfaces/user.interface';

describe('CreateItemPage', () => {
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
    photos: [],
    availability: ItemAvailability.Available,
    dueAt: null,
    rating: { average: null, count: 0 },
    reviews: [],
    pickupAddress: null,
  };

  const baseUser: User = {
    id: 'lender-1',
    email: 'lender@example.com',
    name: 'Lena',
    emailVerified: true,
    isLender: true,
    phoneNumber: null,
    isOnboarded: true,
    authProvider: AuthProvider.Local,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  const validValue: CreateItemBody = {
    title: 'Drill',
    description: 'A drill',
    category: ItemCategory.PowerTools,
    pricePerDayCzk: 100,
    handoverMethod: ItemHandoverMethod.BoxFitting,
    location: 'Brno-střed',
  };

  async function setup(currentUser: Partial<User> | null = baseUser) {
    await TestBed.configureTestingModule({
      imports: [CreateItemPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(
      currentUser === null ? null : { ...baseUser, ...currentUser },
    );

    const fixture = TestBed.createComponent(CreateItemPage);
    const component = fixture.componentInstance;
    const itemService = TestBed.inject(Item);
    const router = TestBed.inject(Router);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    await fixture.whenStable();
    return { fixture, component, itemService, router, alertSpy };
  }

  it('does not call create() when the form is invalid', async () => {
    const { fixture, itemService } = await setup();
    const spy = vi.spyOn(itemService, 'create');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    expect(spy).not.toHaveBeenCalled();
  });

  it('calls create() with the value the form emits', async () => {
    const { fixture, itemService } = await setup();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(itemService, 'create').mockReturnValue(of({ item: mockDetail }));
    fixture.debugElement
      .query(By.directive(ListingForm))
      .componentInstance.submitted.emit(validValue);
    expect(itemService.create).toHaveBeenCalledWith(validValue);
  });

  it('calls Item.create() and navigates to the edit page on success', async () => {
    const { component, itemService, router } = await setup();
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(itemService, 'create').mockReturnValue(of({ item: mockDetail }));

    component.submit(validValue);

    expect(itemService.create).toHaveBeenCalledWith({
      title: 'Drill',
      description: 'A drill',
      category: ItemCategory.PowerTools,
      pricePerDayCzk: 100,
      handoverMethod: ItemHandoverMethod.BoxFitting,
      location: 'Brno-střed',
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Items, mockDetail.id, 'edit'], {
      replaceUrl: true,
    });
  });

  it('shows an error alert when create() fails', async () => {
    const { component, itemService, alertSpy } = await setup();
    vi.spyOn(itemService, 'create').mockReturnValue(throwError(() => new Error('bad request')));

    component.submit(validValue);

    expect(alertSpy).toHaveBeenCalledWith(
      'Could not create this listing. Please check the fields and try again.',
      AlertType.Error,
    );
  });

  it('navigates to /connect (without an alert) on a 403 connect_required error', async () => {
    const { component, itemService, router, alertSpy } = await setup();
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(itemService, 'create').mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: { code: ApiErrorCode.ConnectRequired },
          }),
      ),
    );

    component.submit(validValue);

    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Connect]);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('shows the generic error alert (not a redirect) for a 403 with a different/no code', async () => {
    const { component, itemService, router, alertSpy } = await setup();
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(itemService, 'create').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 })),
    );

    component.submit(validValue);

    expect(navigateSpy).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith(
      'Could not create this listing. Please check the fields and try again.',
      AlertType.Error,
    );
  });
});
