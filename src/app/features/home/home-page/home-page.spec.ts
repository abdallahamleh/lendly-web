import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { HomePage } from './home-page';
import { Item } from '../../../core/services/item';
import { ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import type { ItemSummary } from '../../../core/interfaces/item.interface';

describe('HomePage', () => {
  const mockItem: ItemSummary = {
    id: '1',
    lenderId: 'lender-1',
    title: 'Drill',
    description: 'A drill',
    category: ItemCategory.PowerTools,
    pricePerDayCzk: 100,
    status: ItemStatus.Available,
    handoverMethod: ItemHandoverMethod.BoxFitting,
    location: 'Brno-střed',
    photoUrl: null,
    availability: ItemAvailability.Available,
    dueAt: null,
    ratingAverage: null,
    ratingCount: 0,
  };

  async function setup(searchResult = of({ items: [mockItem], total: 1 })) {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(HomePage);
    const itemService = TestBed.inject(Item);
    vi.spyOn(itemService, 'search').mockReturnValue(searchResult);
    fixture.detectChanges();
    await fixture.whenStable();

    return { fixture, component: fixture.componentInstance, itemService };
  }

  it('shows the headline and intro line above the search', async () => {
    const { fixture } = await setup();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toBe('Rent tools from people in Brno');
    expect(el.querySelector('.intro')?.textContent).toBe(
      'Borrow a drill, ladder or lawnmower for a few days instead of buying one.',
    );
  });

  it('searches on init with no filters', async () => {
    const { itemService } = await setup();
    expect(itemService.search).toHaveBeenCalledWith({
      q: undefined,
      category: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      limit: 20,
      offset: 0,
    });
  });

  it('populates results from the search response', async () => {
    const { component } = await setup();
    expect(component.results()).toEqual([mockItem]);
  });

  it('re-searches with the form values on submit', async () => {
    const { component, itemService } = await setup();
    component.form.setValue({
      q: 'drill',
      category: [ItemCategory.PowerTools, ItemCategory.Garden],
      minPrice: 50,
      maxPrice: 200,
    });
    component.submit();

    expect(itemService.search).toHaveBeenCalledWith({
      q: 'drill',
      category: [ItemCategory.PowerTools, ItemCategory.Garden],
      minPrice: 50,
      maxPrice: 200,
      limit: 20,
      offset: 0,
    });
  });

  it('trims whitespace-only q to undefined before sending', async () => {
    const { component, itemService } = await setup();
    component.form.patchValue({ q: '   ' });
    component.submit();

    expect(itemService.search).toHaveBeenLastCalledWith(expect.objectContaining({ q: undefined }));
  });

  it('shows an error message when search fails', async () => {
    const { component } = await setup(throwError(() => new Error('network error')));
    expect(component.loadErrorMessage()).toBe('Could not load listings. Please try again.');
  });

  it('renders no availability badge — out items no longer come back from search', async () => {
    const { fixture } = await setup(
      of({ items: [{ ...mockItem, availability: ItemAvailability.Out }], total: 1 }),
    );
    expect(fixture.nativeElement.querySelector('.item-availability')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Currently rented');
  });

  describe('rating', () => {
    it('shows "★ 4.5 (12)" on a rated listing', async () => {
      const { fixture } = await setup(
        of({ items: [{ ...mockItem, ratingAverage: 4.5, ratingCount: 12 }], total: 1 }),
      );
      const rating = fixture.nativeElement.querySelector('.item-rating');
      expect(rating?.textContent?.replace(/\s+/g, ' ').trim()).toBe('★ 4.5 (12)');
      expect(rating?.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
        'Rated 4.5 out of 5, 12 reviews',
      );
    });

    it('shows nothing on a listing without reviews', async () => {
      const { fixture } = await setup();
      expect(fixture.nativeElement.querySelector('.item-rating')).toBeNull();
    });
  });

  describe('Load more', () => {
    const secondItem: ItemSummary = { ...mockItem, id: '2' };

    it('appends the next page of results and requests the next offset', async () => {
      const { component, itemService } = await setup(of({ items: [mockItem], total: 2 }));
      vi.spyOn(itemService, 'search').mockReturnValue(of({ items: [secondItem], total: 2 }));

      component.loadMore();

      expect(itemService.search).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 20, offset: 1 }),
      );
      expect(component.results()).toEqual([mockItem, secondItem]);
    });

    it('hides the Load more button once all results are loaded', async () => {
      const { fixture } = await setup(of({ items: [mockItem], total: 1 }));
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.load-more')).toBeNull();
    });

    it('shows the Load more button when more results remain', async () => {
      const { fixture } = await setup(of({ items: [mockItem], total: 2 }));
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.load-more')).not.toBeNull();
    });

    it('resets to offset 0 and replaces results when the filters change', async () => {
      const { component, itemService } = await setup(of({ items: [mockItem], total: 2 }));
      vi.spyOn(itemService, 'search').mockReturnValue(of({ items: [secondItem], total: 2 }));
      component.loadMore();
      expect(component.results()).toEqual([mockItem, secondItem]);

      vi.spyOn(itemService, 'search').mockReturnValue(of({ items: [mockItem], total: 1 }));
      component.form.patchValue({ q: 'drill' });
      component.submit();

      expect(itemService.search).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0 }));
      expect(component.results()).toEqual([mockItem]);
    });

    it('reuses the last submitted filters, not unsubmitted form edits, when loading more', async () => {
      const { component, itemService } = await setup(of({ items: [mockItem], total: 2 }));
      component.form.setValue({
        q: 'drill',
        category: [ItemCategory.PowerTools],
        minPrice: 50,
        maxPrice: 200,
      });
      component.submit(); // submits filter A

      // Edit the form to filter B without submitting.
      component.form.setValue({
        q: 'ladder',
        category: [ItemCategory.Garden],
        minPrice: 10,
        maxPrice: 30,
      });

      vi.spyOn(itemService, 'search').mockReturnValue(of({ items: [secondItem], total: 2 }));
      component.loadMore();

      expect(itemService.search).toHaveBeenLastCalledWith({
        q: 'drill',
        category: [ItemCategory.PowerTools],
        minPrice: 50,
        maxPrice: 200,
        limit: 20,
        offset: 1,
      });
    });

    it('drops a stale load-more response that resolves after a filter change (switchMap race)', async () => {
      const { component, itemService } = await setup(of({ items: [mockItem], total: 5 }));
      const responses: Subject<{ items: ItemSummary[]; total: number }>[] = [];
      vi.spyOn(itemService, 'search').mockImplementation(() => {
        const subject = new Subject<{ items: ItemSummary[]; total: number }>();
        responses.push(subject);
        return subject;
      });

      component.loadMore(); // in-flight request #0: old filters, offset 20
      component.form.patchValue({ q: 'ladder' });
      component.submit(); // in-flight request #1: new filters, offset 0 — cancels #0 via switchMap

      const newFilterItem: ItemSummary = { ...mockItem, id: 'new-1' };
      // The new filter's response lands first; the stale load-more response
      // for the OLD filters lands after it and must be ignored.
      responses[1].next({ items: [newFilterItem], total: 1 });
      responses[0].next({ items: [secondItem], total: 5 });

      expect(component.results()).toEqual([newFilterItem]);
      expect(component.total()).toBe(1);
    });
  });

  describe('loading state', () => {
    it('shows a progress bar while loading', async () => {
      const { fixture, component } = await setup();
      component.loading.set(true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
    });

    it('hides the progress bar once loading finishes', async () => {
      const { fixture } = await setup();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('mat-progress-bar')).toBeNull();
    });
  });

  describe('price validation', () => {
    it('blocks the search and does not call Item.search() for a decimal min price', async () => {
      const { component, itemService } = await setup();
      const callsBeforeSubmit = vi.mocked(itemService.search).mock.calls.length;
      component.form.patchValue({ minPrice: 1.5 });

      component.submit();

      expect(vi.mocked(itemService.search).mock.calls.length).toBe(callsBeforeSubmit);
      expect(component.form.controls.minPrice.hasError('notInteger')).toBe(true);
    });

    it('blocks the search and does not call Item.search() for a negative max price', async () => {
      const { component, itemService } = await setup();
      const callsBeforeSubmit = vi.mocked(itemService.search).mock.calls.length;
      component.form.patchValue({ maxPrice: -5 });

      component.submit();

      expect(vi.mocked(itemService.search).mock.calls.length).toBe(callsBeforeSubmit);
      expect(component.form.controls.maxPrice.hasError('min')).toBe(true);
    });

    it('shows an inline error for a decimal min price', async () => {
      const { fixture, component } = await setup();
      component.form.controls.minPrice.setValue(1.5);
      component.form.controls.minPrice.markAsTouched();
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain('Min price must be a whole number.');
    });

    it('shows an inline error for a negative max price', async () => {
      const { fixture, component } = await setup();
      component.form.controls.maxPrice.setValue(-5);
      component.form.controls.maxPrice.markAsTouched();
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain("Max price can't be negative.");
    });

    it('allows the search once a valid whole, non-negative price is entered', async () => {
      const { component, itemService } = await setup();
      component.form.patchValue({ minPrice: 50, maxPrice: 200 });

      component.submit();

      expect(itemService.search).toHaveBeenLastCalledWith(
        expect.objectContaining({ minPrice: 50, maxPrice: 200 }),
      );
    });
  });
});
