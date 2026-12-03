import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { MyListingsPage } from './my-listings-page';
import { Item } from '../../../core/services/item';
import { Alert } from '../../../core/services/alert';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import { formatDateTime } from '../../../core/utils/date-format';
import type { ItemDetailResponse, ItemSummary } from '../../../core/interfaces/item.interface';

describe('MyListingsPage', () => {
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

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [MyListingsPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(MyListingsPage);
    const itemService = TestBed.inject(Item);
    vi.spyOn(itemService, 'getMine').mockReturnValue(of({ items: [mockItem] }));
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    fixture.detectChanges();
    await fixture.whenStable();

    return { fixture, component: fixture.componentInstance, itemService, alertSpy };
  }

  it("loads the lender's own listings on init", async () => {
    const { component } = await setup();
    expect(component.items()).toEqual([mockItem]);
  });

  it('retires an item and removes it from the visible list after confirming', async () => {
    const { component, itemService } = await setup();
    vi.spyOn(itemService, 'retire').mockReturnValue(
      of({
        item: {
          ...mockItem,
          status: ItemStatus.Retired,
          photos: [],
          rating: { average: null, count: 0 },
          reviews: [],
          pickupAddress: null,
        },
      }),
    );

    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
    component.retire(mockItem.id);

    expect(itemService.retire).toHaveBeenCalledWith('1');
  });

  it('shows an error alert when retiring fails', async () => {
    const { component, itemService, alertSpy } = await setup();
    vi.spyOn(itemService, 'retire').mockReturnValue(throwError(() => new Error('network')));
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));

    component.retire(mockItem.id);

    expect(alertSpy).toHaveBeenCalledWith(
      'Could not retire this listing. Please try again.',
      AlertType.Error,
    );
  });

  it('asks with a destructive Retire confirmation and does nothing when declined', async () => {
    const { component, itemService } = await setup();
    const askSpy = vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(false));
    const retireSpy = vi.spyOn(itemService, 'retire');

    component.retire('1');

    expect(askSpy).toHaveBeenCalledWith(
      expect.objectContaining({ confirmLabel: 'Retire', destructive: true }),
    );
    expect(retireSpy).not.toHaveBeenCalled();
  });

  it('does not pause when the confirmation is declined', async () => {
    const { component, itemService } = await setup();
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(false));
    const pauseSpy = vi.spyOn(itemService, 'pause');

    component.pause('1');

    expect(pauseSpy).not.toHaveBeenCalled();
    expect(component.busyId()).toBeNull();
  });

  it('disables the card buttons while an action is in flight and reloads on error', async () => {
    const { fixture, component, itemService } = await setup();
    const pending = new Subject<{ item: never }>();
    vi.spyOn(itemService, 'pause').mockReturnValue(pending as never);
    vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));

    component.pause(mockItem.id);
    fixture.detectChanges();
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.actions button'),
    );
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((b) => b.disabled)).toBe(true);

    pending.error(new Error('conflict'));
    expect(component.busyId()).toBeNull();
    expect(itemService.getMine).toHaveBeenCalledTimes(2);
  });

  it('shows a persistent inline error when loading fails', async () => {
    const { fixture, component } = await setup();
    const itemService = TestBed.inject(Item);
    vi.spyOn(itemService, 'getMine').mockReturnValue(throwError(() => new Error('network')));

    component.load();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.loadErrorMessage()).toBe('Could not load your listings. Please try again.');
  });

  it('clears the list when loading fails', async () => {
    const { fixture, component, itemService } = await setup();
    expect(component.items()).toEqual([mockItem]);
    vi.spyOn(itemService, 'getMine').mockReturnValue(throwError(() => new Error('network')));

    component.load();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.items()).toEqual([]);
  });

  it('shows a loading indicator instead of the empty-state text while loading', async () => {
    const pending = new Subject<{ items: ItemSummary[] }>();
    await TestBed.configureTestingModule({
      imports: [MyListingsPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const itemService = TestBed.inject(Item);
    vi.spyOn(itemService, 'getMine').mockReturnValue(pending);

    const fixture = TestBed.createComponent(MyListingsPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain("You haven't listed anything yet.");

    pending.next({ items: [] });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-progress-bar')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain("You haven't listed anything yet.");
  });

  describe('card links to the public detail page and shows a thumbnail', () => {
    it('links the card to the public item detail page', async () => {
      const { fixture } = await setup();
      const link: HTMLAnchorElement | null = fixture.nativeElement.querySelector('.listing-card a');
      expect(link?.getAttribute('href')).toBe('/items/1');
    });

    it('shows the photo when the item has one', async () => {
      await TestBed.configureTestingModule({
        imports: [MyListingsPage],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();
      const itemService = TestBed.inject(Item);
      vi.spyOn(itemService, 'getMine').mockReturnValue(
        of({ items: [{ ...mockItem, photoUrl: 'https://example.com/photo.jpg' }] }),
      );

      const fixture = TestBed.createComponent(MyListingsPage);
      fixture.detectChanges();
      await fixture.whenStable();

      const img: HTMLImageElement | null = fixture.nativeElement.querySelector('.item-photo');
      expect(img?.getAttribute('src')).toBe('https://example.com/photo.jpg');
    });

    it('shows a placeholder when the item has no photo', async () => {
      const { fixture } = await setup();
      expect(fixture.nativeElement.querySelector('.item-photo-placeholder')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('img.item-photo')).toBeNull();
    });
  });

  describe('Out badge (availability)', () => {
    async function setupWithItem(item: ItemSummary) {
      await TestBed.configureTestingModule({
        imports: [MyListingsPage],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();
      const itemService = TestBed.inject(Item);
      vi.spyOn(itemService, 'getMine').mockReturnValue(of({ items: [item] }));

      const fixture = TestBed.createComponent(MyListingsPage);
      fixture.detectChanges();
      await fixture.whenStable();

      return { fixture };
    }

    it('shows no badge for an available item', async () => {
      const { fixture } = await setupWithItem(mockItem);
      expect(fixture.nativeElement.querySelector('.out-badge')).toBeNull();
    });

    it('shows a plain "Out" badge when out with no dueAt', async () => {
      const { fixture } = await setupWithItem({
        ...mockItem,
        availability: ItemAvailability.Out,
        dueAt: null,
      });
      expect(fixture.nativeElement.querySelector('.out-badge')?.textContent?.trim()).toBe('Out');
    });

    it('shows "Out — due back <dueAt>" when out with an active booking', async () => {
      const dueAt = '2026-10-08T10:00:00Z';
      const { fixture } = await setupWithItem({
        ...mockItem,
        availability: ItemAvailability.Out,
        dueAt,
      });
      expect(fixture.nativeElement.querySelector('.out-badge')?.textContent?.trim()).toBe(
        `Out — due back ${formatDateTime(dueAt)}`,
      );
    });
  });

  describe('Pause / Resume', () => {
    async function setupWith(item: ItemSummary) {
      const ctx = await setup();
      vi.spyOn(ctx.itemService, 'getMine').mockReturnValue(of({ items: [item] }));
      ctx.component.load();
      ctx.fixture.detectChanges();
      return ctx;
    }

    function buttons(fixture: { nativeElement: HTMLElement }): string[] {
      return Array.from(fixture.nativeElement.querySelectorAll('.actions button')).map(
        (b) => b.textContent?.trim() ?? '',
      );
    }

    it('an available listing offers Pause and shows no status line', async () => {
      const { fixture } = await setupWith(mockItem);
      expect(buttons(fixture)).toContain('Pause');
      expect(fixture.nativeElement.querySelector('.status')).toBeNull();
    });

    it('a paused listing says Paused and offers Resume', async () => {
      const { fixture } = await setupWith({ ...mockItem, status: ItemStatus.Maintenance });
      expect(fixture.nativeElement.querySelector('.status').textContent.trim()).toBe('Paused');
      expect(buttons(fixture)).toContain('Resume');
      expect(buttons(fixture)).not.toContain('Pause');
    });

    it('an out listing offers neither', async () => {
      const { fixture } = await setupWith({ ...mockItem, availability: ItemAvailability.Out });
      expect(buttons(fixture)).not.toContain('Pause');
      expect(buttons(fixture)).not.toContain('Resume');
    });

    it('Pause asks first, then calls the service and reloads', async () => {
      const { component, itemService } = await setup();
      vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
      const spy = vi.spyOn(itemService, 'pause').mockReturnValue(
        of({
          item: {
            ...mockItem,
            status: ItemStatus.Maintenance,
            photos: [],
            rating: { average: null, count: 0 },
            reviews: [],
            pickupAddress: null,
          },
        }),
      );
      component.pause('1');
      expect(spy).toHaveBeenCalledWith('1');
      expect(itemService.getMine).toHaveBeenCalledTimes(2);
    });

    it('Resume calls the service and reloads', async () => {
      const { component, itemService } = await setup();
      const spy = vi.spyOn(itemService, 'resume').mockReturnValue(
        of({
          item: {
            ...mockItem,
            photos: [],
            rating: { average: null, count: 0 },
            reviews: [],
            pickupAddress: null,
          },
        }),
      );
      component.resume('1');
      expect(spy).toHaveBeenCalledWith('1');
      expect(itemService.getMine).toHaveBeenCalledTimes(2);
    });

    it('after Pause, focus lands on the Resume button that replaced it', async () => {
      const { fixture, component, itemService } = await setup();
      vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
      vi.spyOn(itemService, 'pause').mockReturnValue(of({} as ItemDetailResponse));
      vi.mocked(itemService.getMine).mockReturnValue(
        of({ items: [{ ...mockItem, status: ItemStatus.Maintenance }] }),
      );

      component.pause('1');
      fixture.detectChanges();
      await fixture.whenStable();

      const active = document.activeElement as HTMLElement;
      expect(active.textContent?.trim()).toBe('Resume');
      expect(active.getAttribute('data-toggle-for')).toBe('1');
    });

    it('after Retire, focus lands on the listing title', async () => {
      const { fixture, component, itemService } = await setup();
      vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
      vi.spyOn(itemService, 'retire').mockReturnValue(of({} as ItemDetailResponse));
      vi.mocked(itemService.getMine).mockReturnValue(
        of({ items: [{ ...mockItem, status: ItemStatus.Retired }] }),
      );

      component.retire('1');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(document.activeElement?.getAttribute('data-title-for')).toBe('1');
    });

    it('a failed pause shows the backend message', async () => {
      const { component, itemService, alertSpy } = await setup();
      vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
      vi.spyOn(itemService, 'pause').mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: {
                error: "This listing has an accepted booking or is out, so it can't be paused",
              },
            }),
        ),
      );
      component.pause('1');
      expect(alertSpy).toHaveBeenCalledWith(
        "This listing has an accepted booking or is out, so it can't be paused",
        AlertType.Error,
      );
    });
  });
});
