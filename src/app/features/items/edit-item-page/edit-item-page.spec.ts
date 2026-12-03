import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideHttpClient, HttpErrorResponse } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { EditItemPage } from './edit-item-page';
import { ItemPhotos } from '../item-photos/item-photos';
import { ListingForm } from '../listing-form/listing-form';
import { Item } from '../../../core/services/item';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import type { CreateItemBody, ItemDetail } from '../../../core/interfaces/item.interface';
import type { User } from '../../../core/interfaces/user.interface';

describe('EditItemPage', () => {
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

  // isOwner is computed from Auth, so the spy goes on before TestBed.createComponent().
  const ownerUser: User = {
    id: 'lender-1',
    email: 'lender@example.com',
    name: 'Lender',
    emailVerified: true,
    isLender: true,
    phoneNumber: null,
    isOnboarded: true,
    authProvider: AuthProvider.Local,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  const savedValue: CreateItemBody = {
    title: 'Drill',
    description: 'A drill',
    category: ItemCategory.PowerTools,
    pricePerDayCzk: 100,
    handoverMethod: ItemHandoverMethod.BoxFitting,
    location: 'Brno-střed',
  };

  async function setup(detail: ItemDetail = mockDetail, currentUser: User | null = ownerUser) {
    await TestBed.configureTestingModule({
      imports: [EditItemPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => '1' } } },
        },
      ],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue(currentUser);

    const fixture = TestBed.createComponent(EditItemPage);
    const itemService = TestBed.inject(Item);
    vi.spyOn(itemService, 'getById').mockReturnValue(of({ item: detail }));
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    fixture.detectChanges();
    await fixture.whenStable();

    return { fixture, component: fixture.componentInstance, itemService, alertSpy };
  }

  it('loads the item and prefills the form', async () => {
    const { fixture, component } = await setup();
    const form = fixture.debugElement.query(By.directive(ListingForm))
      .componentInstance as ListingForm;
    expect(form.form.controls.title.value).toBe('Drill');
    expect(form.form.controls.pricePerDayCzk.value).toBe(100);
    expect(component.item()).toEqual(mockDetail);
  });

  it('prefills the saved pickup address', async () => {
    const { fixture } = await setup({
      ...mockDetail,
      handoverMethod: ItemHandoverMethod.OversizedHazmat,
      pickupAddress: 'Kounicova 10',
    });
    const form = fixture.debugElement.query(By.directive(ListingForm))
      .componentInstance as ListingForm;
    expect(form.form.controls.pickupAddress.value).toBe('Kounicova 10');
  });

  it('shows "This listing is retired" instead of the form for a retired item', async () => {
    const { fixture } = await setup({ ...mockDetail, status: ItemStatus.Retired });
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('This listing is retired');
    expect(el.querySelector('form')).toBeNull();
  });

  it('shows a persistent inline error when the item fails to load', async () => {
    await TestBed.configureTestingModule({
      imports: [EditItemPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => '1' } } },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(EditItemPage);
    const itemService = TestBed.inject(Item);
    vi.spyOn(itemService, 'getById').mockReturnValue(throwError(() => new Error('not found')));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.loadErrorMessage()).toBe('This listing could not be loaded.');
  });

  it('calls Item.update() with the value the form emits', async () => {
    const { fixture, itemService } = await setup();
    vi.spyOn(itemService, 'update').mockReturnValue(
      of({ item: { ...mockDetail, pricePerDayCzk: 150 } }),
    );

    const form = fixture.debugElement.query(By.directive(ListingForm))
      .componentInstance as ListingForm;
    form.form.controls.pricePerDayCzk.setValue(150);
    form.submit();

    expect(itemService.update).toHaveBeenCalledWith('1', { ...savedValue, pricePerDayCzk: 150 });
  });

  it('shows an error alert when update() fails', async () => {
    const { component, itemService, alertSpy } = await setup();
    vi.spyOn(itemService, 'update').mockReturnValue(throwError(() => new Error('bad request')));

    component.submit(savedValue);

    expect(alertSpy).toHaveBeenCalledWith(
      'Could not save your changes. Please try again.',
      AlertType.Error,
    );
  });

  it('shows the backend message when saving fails with handover_method_locked', async () => {
    const { component, itemService, alertSpy } = await setup();
    vi.spyOn(itemService, 'update').mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              error: "Can't change the handover method while this item has an active booking",
              code: 'x',
            },
          }),
      ),
    );

    component.submit(savedValue);

    expect(alertSpy).toHaveBeenCalledWith(
      "Can't change the handover method while this item has an active booking",
      AlertType.Error,
    );
  });

  it('passes the item id and photos down to the shared photo section', async () => {
    const { fixture } = await setup();
    const photoSection = fixture.nativeElement.querySelector('app-item-photos img');
    expect(photoSection.getAttribute('src')).toBe('https://example.com/photo.jpg');
  });

  it('updates item() when the photo section emits itemUpdated', async () => {
    const { fixture, component } = await setup();
    const updated = { ...mockDetail, photos: [] };
    const photoSection = fixture.debugElement.query(By.directive(ItemPhotos))
      .componentInstance as ItemPhotos;

    photoSection.itemUpdated.emit(updated);

    expect(component.item()).toEqual(updated);
  });

  it('retires the item and navigates to My Listings after confirming', async () => {
    const { component, itemService } = await setup();
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
    vi.spyOn(itemService, 'retire').mockReturnValue(
      of({ item: { ...mockDetail, status: ItemStatus.Retired } }),
    );

    component.retire();

    expect(itemService.retire).toHaveBeenCalledWith('1');
    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.MyListings]);
  });

  it('does not retire when the confirmation is declined', async () => {
    const { component, itemService } = await setup();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(false));
    const retireSpy = vi.spyOn(itemService, 'retire');

    component.retire();

    expect(retireSpy).not.toHaveBeenCalled();
    expect(component.retiring()).toBe(false);
  });

  it('shows an error alert when retiring fails', async () => {
    const { component, itemService, alertSpy } = await setup();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
    vi.spyOn(itemService, 'retire').mockReturnValue(throwError(() => new Error('bad request')));

    component.retire();

    expect(alertSpy).toHaveBeenCalledWith(
      'Could not retire this listing. Please try again.',
      AlertType.Error,
    );
  });

  it('hides the upload control once the listing has 5 photos', async () => {
    const fivePhotos = Array.from({ length: 5 }, (_, i) => ({
      id: `p${i}`,
      url: `https://example.com/${i}.jpg`,
    }));
    const { fixture } = await setup({ ...mockDetail, photos: fivePhotos });

    const input = fixture.nativeElement.querySelector('input[type="file"]');
    expect(input).toBeNull();
  });

  it('shows the upload control when under the 5-photo cap', async () => {
    const { fixture } = await setup();

    const input = fixture.nativeElement.querySelector('input[type="file"]');
    expect(input).not.toBeNull();
  });

  describe('ownership check', () => {
    it('shows the edit form for the listing owner', async () => {
      const { fixture } = await setup(mockDetail, ownerUser);
      expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('does not belong to you');
    });

    it('hides the edit form and shows an ownership error for a non-owner', async () => {
      const { fixture } = await setup(mockDetail, { ...ownerUser, id: 'someone-else' });
      expect(fixture.nativeElement.querySelector('form')).toBeNull();
      expect(fixture.nativeElement.textContent).toContain('does not belong to you');
    });
  });
});
