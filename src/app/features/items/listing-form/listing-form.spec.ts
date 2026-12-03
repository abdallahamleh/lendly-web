import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ListingForm } from './listing-form';
import { Auth } from '../../../core/services/auth';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import { ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import type { CreateItemBody } from '../../../core/interfaces/item.interface';
import type { User } from '../../../core/interfaces/user.interface';

describe('ListingForm', () => {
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

  async function setup(currentUser: Partial<User> = {}) {
    await TestBed.configureTestingModule({
      imports: [ListingForm],
      providers: [provideRouter([])],
    }).compileComponents();

    vi.spyOn(TestBed.inject(Auth), 'currentUser').mockReturnValue({ ...baseUser, ...currentUser });

    const fixture = TestBed.createComponent(ListingForm);
    const component = fixture.componentInstance;
    const submitted = vi.fn();
    component.submitted.subscribe(submitted);
    await fixture.whenStable();
    return { fixture, component, submitted };
  }

  it('does not emit when the form is invalid and marks fields as touched', async () => {
    const { component, submitted } = await setup();
    component.submit();
    expect(submitted).not.toHaveBeenCalled();
    expect(component.form.controls.title.touched).toBe(true);
  });

  it('emits the typed value when the form is valid', async () => {
    const { component, submitted } = await setup();
    component.form.patchValue(validValue);
    component.submit();
    expect(submitted).toHaveBeenCalledWith(validValue);
  });

  it('prefills from initialValue', async () => {
    const { fixture, component } = await setup();
    fixture.componentRef.setInput('initialValue', validValue);
    await fixture.whenStable();
    expect(component.form.getRawValue()).toEqual({ ...validValue, pickupAddress: '' });
  });

  it('uses the create labels by default and the given labels when set', async () => {
    const { fixture } = await setup();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    expect(button.textContent).toContain('Create listing');

    fixture.componentRef.setInput('submitLabel', 'Save changes');
    fixture.componentRef.setInput('submittingLabel', 'Saving…');
    await fixture.whenStable();
    expect(button.textContent).toContain('Save changes');

    fixture.componentRef.setInput('submitting', true);
    await fixture.whenStable();
    expect(button.textContent).toContain('Saving…');
    expect(button.disabled).toBe(true);
  });

  describe('Handover method options', () => {
    function radioTexts(fixture: { nativeElement: HTMLElement }): string[] {
      return Array.from(fixture.nativeElement.querySelectorAll('mat-radio-button')).map((el) =>
        (el.textContent ?? '').trim(),
      );
    }

    it('lists the in-person option first, with its plain label', async () => {
      const { fixture } = await setup();
      const texts = radioTexts(fixture);
      expect(texts).toHaveLength(2);
      expect(texts[0]).toBe(
        'In person — you meet the customer to hand it over (required for oversized, fuel-powered or bladed tools)',
      );
      expect(texts[1]).toContain('Fits a Packeta Z-BOX');
    });

    it('defaults a new listing to in person', async () => {
      const { component } = await setup();
      expect(component.form.controls.handoverMethod.value).toBe(ItemHandoverMethod.OversizedHazmat);
    });

    it('listing form offers the Z-BOX method on a new listing', async () => {
      const { fixture } = await setup();
      expect(radioTexts(fixture)).toHaveLength(2);
    });
  });

  describe('Price validation', () => {
    it('rejects a decimal price', async () => {
      const { component } = await setup();
      component.form.controls.pricePerDayCzk.setValue(12.5);

      expect(component.form.controls.pricePerDayCzk.hasError('notInteger')).toBe(true);
      expect(component.form.valid).toBe(false);
    });

    it('accepts a whole-number price', async () => {
      const { component } = await setup();
      component.form.controls.pricePerDayCzk.setValue(100);

      expect(component.form.controls.pricePerDayCzk.hasError('notInteger')).toBe(false);
    });

    it('rejects a price below 8 and accepts exactly 8', async () => {
      const { component } = await setup();
      component.form.controls.pricePerDayCzk.setValue(7);
      expect(component.form.controls.pricePerDayCzk.hasError('min')).toBe(true);

      component.form.controls.pricePerDayCzk.setValue(8);
      expect(component.form.controls.pricePerDayCzk.hasError('min')).toBe(false);
    });

    it('rejects a price over 100000', async () => {
      const { component } = await setup();
      component.form.controls.pricePerDayCzk.setValue(100001);

      expect(component.form.controls.pricePerDayCzk.hasError('max')).toBe(true);
    });

    it('accepts a price of exactly 100000', async () => {
      const { component } = await setup();
      component.form.controls.pricePerDayCzk.setValue(100000);

      expect(component.form.controls.pricePerDayCzk.hasError('max')).toBe(false);
    });

    it('does not emit for a decimal price', async () => {
      const { component, submitted } = await setup();
      component.form.patchValue({ ...validValue, pricePerDayCzk: 12.5 });

      component.submit();

      expect(submitted).not.toHaveBeenCalled();
    });
  });

  it('ties the handover error to the radio group when no method is chosen', async () => {
    const { fixture, component } = await setup();
    const group: HTMLElement = fixture.nativeElement.querySelector('mat-radio-group');
    expect(group.getAttribute('aria-required')).toBe('true');
    expect(group.getAttribute('aria-describedby')).toBeNull();

    component.form.controls.handoverMethod.setValue(null);
    component.form.controls.handoverMethod.markAsTouched();
    fixture.detectChanges();

    const error: HTMLElement = fixture.nativeElement.querySelector('#handover-method-error');
    expect(error.getAttribute('role')).toBe('alert');
    expect(group.getAttribute('aria-describedby')).toBe('handover-method-error');
    expect(group.getAttribute('aria-invalid')).toBe('true');
  });

  describe('Box-fitting pickup point hint', () => {
    it('shows the hint when box_fitting is selected and the lender has no default pickup point', async () => {
      const { fixture, component } = await setup({ packetaDefaultPickupPointId: null });
      component.form.controls.handoverMethod.setValue(ItemHandoverMethod.BoxFitting);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.hint')).not.toBeNull();
    });

    it('hides the hint when the lender already has a default pickup point', async () => {
      const { fixture, component } = await setup({ packetaDefaultPickupPointId: '4242' });
      component.form.controls.handoverMethod.setValue(ItemHandoverMethod.BoxFitting);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.hint')).toBeNull();
    });

    it('hides the hint for oversized_hazmat regardless of pickup point', async () => {
      const { fixture, component } = await setup({ packetaDefaultPickupPointId: null });
      component.form.controls.handoverMethod.setValue(ItemHandoverMethod.OversizedHazmat);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.hint')).toBeNull();
    });

    it('renders a link to Settings in the hint', async () => {
      const { fixture, component } = await setup({ packetaDefaultPickupPointId: null });
      component.form.controls.handoverMethod.setValue(ItemHandoverMethod.BoxFitting);
      fixture.detectChanges();

      const link = fixture.nativeElement.querySelector('.hint a');
      expect(link).not.toBeNull();
      expect(link.getAttribute('href')).toBe('/settings');
    });
  });

  describe('Pickup address', () => {
    const inPersonValue: CreateItemBody = {
      ...validValue,
      handoverMethod: ItemHandoverMethod.OversizedHazmat,
    };
    const addressInput = (fixture: { nativeElement: HTMLElement }): HTMLInputElement | null =>
      fixture.nativeElement.querySelector('input[formControlName="pickupAddress"]');

    it('is shown for an in-person listing, with its label', async () => {
      const { fixture } = await setup();
      expect(addressInput(fixture)).not.toBeNull();
      // Short label (never cut off on a phone); the privacy note is the hint below it.
      expect(fixture.nativeElement.textContent).toContain('Pickup address');
      expect(fixture.nativeElement.textContent).toContain(
        'Shared with the customer after payment.',
      );
    });

    it('is hidden for a Z-BOX listing and keeps its value when switching back', async () => {
      const { fixture, component } = await setup();
      component.form.controls.pickupAddress.setValue('Kounicova 10');
      component.form.controls.handoverMethod.setValue(ItemHandoverMethod.BoxFitting);
      await fixture.whenStable();
      expect(addressInput(fixture)).toBeNull();

      component.form.controls.handoverMethod.setValue(ItemHandoverMethod.OversizedHazmat);
      await fixture.whenStable();
      expect(addressInput(fixture)?.value).toBe('Kounicova 10');
    });

    it('sends the trimmed address for an in-person listing', async () => {
      const { component, submitted } = await setup();
      component.form.patchValue({ ...inPersonValue, pickupAddress: '  Kounicova 10  ' });
      component.submit();
      expect(submitted).toHaveBeenCalledWith({ ...inPersonValue, pickupAddress: 'Kounicova 10' });
    });

    it('sends an empty string to clear the address', async () => {
      const { component, submitted } = await setup();
      component.form.patchValue({ ...inPersonValue, pickupAddress: '   ' });
      component.submit();
      expect(submitted).toHaveBeenCalledWith({ ...inPersonValue, pickupAddress: '' });
    });

    it('leaves the address out for a Z-BOX listing, so the saved one is kept', async () => {
      const { component, submitted } = await setup();
      component.form.patchValue({ ...validValue, pickupAddress: 'Kounicova 10' });
      component.submit();
      expect(submitted).toHaveBeenCalledWith(validValue);
    });

    it('rejects more than 200 characters', async () => {
      const { component } = await setup();
      component.form.controls.pickupAddress.setValue('a'.repeat(201));
      expect(component.form.controls.pickupAddress.hasError('maxlength')).toBe(true);
    });

    it('prefills the saved address', async () => {
      const { fixture, component } = await setup();
      fixture.componentRef.setInput('initialValue', {
        ...inPersonValue,
        pickupAddress: 'Kounicova 10',
      });
      await fixture.whenStable();
      expect(component.form.controls.pickupAddress.value).toBe('Kounicova 10');
    });
  });
});
