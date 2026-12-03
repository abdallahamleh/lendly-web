import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError, Subject } from 'rxjs';
import { ItemPhotos } from './item-photos';
import { Item } from '../../../core/services/item';
import { Alert } from '../../../core/services/alert';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import type { ItemDetail } from '../../../core/interfaces/item.interface';

describe('ItemPhotos', () => {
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

  async function setup(photos: { id: string; url: string }[] = mockDetail.photos) {
    await TestBed.configureTestingModule({
      imports: [ItemPhotos],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const fixture = TestBed.createComponent(ItemPhotos);
    fixture.componentRef.setInput('itemId', '1');
    fixture.componentRef.setInput('photos', photos);
    const itemService = TestBed.inject(Item);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    const confirmSpy = vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
    fixture.detectChanges();

    return { fixture, component: fixture.componentInstance, itemService, alertSpy, confirmSpy };
  }

  it('uploads a photo and emits the updated item', async () => {
    const { component, itemService } = await setup();
    const updated = {
      ...mockDetail,
      photos: [...mockDetail.photos, { id: 'p2', url: 'https://example.com/2.jpg' }],
    };
    vi.spyOn(itemService, 'uploadPhoto').mockReturnValue(of({ item: updated }));
    const emitSpy = vi.spyOn(component.itemUpdated, 'emit');
    const file = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
    const inputEl = { files: [file], value: 'C:\\fakepath\\photo.jpg' };

    component.onFileSelected({ target: inputEl } as unknown as Event);

    expect(itemService.uploadPhoto).toHaveBeenCalledWith('1', file);
    expect(emitSpy).toHaveBeenCalledWith(updated);
    expect(inputEl.value).toBe('');
  });

  it('shows an error alert when upload fails, and still resets the input', async () => {
    const { component, itemService, alertSpy } = await setup();
    vi.spyOn(itemService, 'uploadPhoto').mockReturnValue(
      throwError(() => new Error('bad request')),
    );
    const file = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
    const inputEl = { files: [file], value: 'C:\\fakepath\\photo.jpg' };

    component.onFileSelected({ target: inputEl } as unknown as Event);

    expect(alertSpy).toHaveBeenCalledWith(
      'Could not upload this photo. Please try again.',
      AlertType.Error,
    );
    expect(inputEl.value).toBe('');
  });

  it('rejects an oversized file without calling the service', async () => {
    const { component, itemService, alertSpy } = await setup();
    const spy = vi.spyOn(itemService, 'uploadPhoto');
    const bigFile = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.jpg', {
      type: 'image/jpeg',
    });
    const inputEl = { files: [bigFile], value: 'x' };

    component.onFileSelected({ target: inputEl } as unknown as Event);

    expect(spy).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith(
      'Photo must be a JPEG, PNG, or WebP under 10 MB.',
      AlertType.Error,
    );
    expect(inputEl.value).toBe('');
  });

  it('rejects a disallowed file type without calling the service', async () => {
    const { component, itemService, alertSpy } = await setup();
    const spy = vi.spyOn(itemService, 'uploadPhoto');
    const badFile = new File(['bytes'], 'doc.pdf', { type: 'application/pdf' });
    const inputEl = { files: [badFile], value: 'x' };

    component.onFileSelected({ target: inputEl } as unknown as Event);

    expect(spy).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith(
      'Photo must be a JPEG, PNG, or WebP under 10 MB.',
      AlertType.Error,
    );
  });

  it('disables the file input and delete buttons while uploading', async () => {
    const { fixture, component, itemService } = await setup();
    vi.spyOn(itemService, 'uploadPhoto').mockReturnValue(new Subject());
    const file = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });

    component.onFileSelected({ target: { files: [file], value: '' } } as unknown as Event);
    fixture.detectChanges();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
    const deleteButton: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(input.disabled).toBe(true);
    expect(deleteButton.disabled).toBe(true);
  });

  it('deletes a photo and emits the updated item', async () => {
    const { component, itemService } = await setup();
    const updated = { ...mockDetail, photos: [] };
    vi.spyOn(itemService, 'deletePhoto').mockReturnValue(of({ item: updated }));
    const emitSpy = vi.spyOn(component.itemUpdated, 'emit');

    component.deletePhoto('p1', 0);

    expect(itemService.deletePhoto).toHaveBeenCalledWith('1', 'p1');
    expect(emitSpy).toHaveBeenCalledWith(updated);
  });

  it('disables the delete buttons while a delete is in flight', async () => {
    const { fixture, component, itemService } = await setup();
    const pending = new Subject<{ item: ItemDetail }>();
    vi.spyOn(itemService, 'deletePhoto').mockReturnValue(pending);

    component.deletePhoto('p1', 0);
    fixture.detectChanges();
    const deleteButton: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(deleteButton.disabled).toBe(true);

    pending.next({ item: { ...mockDetail, photos: [] } });
    fixture.detectChanges();
    expect(component.deleting()).toBe(false);
  });

  it('shows an error alert when delete fails', async () => {
    const { component, itemService, alertSpy } = await setup();
    vi.spyOn(itemService, 'deletePhoto').mockReturnValue(
      throwError(() => new Error('bad request')),
    );

    component.deletePhoto('p1', 0);

    expect(alertSpy).toHaveBeenCalledWith(
      'Could not delete this photo. Please try again.',
      AlertType.Error,
    );
  });

  it('does not delete when the confirm is canceled', async () => {
    const { component, itemService, confirmSpy } = await setup();
    const deleteSpy = vi.spyOn(itemService, 'deletePhoto');
    confirmSpy.mockReturnValueOnce(of(false));

    component.deletePhoto('p1', 0);

    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it('asks with a destructive Delete confirmation', async () => {
    const { component, itemService, confirmSpy } = await setup();
    vi.spyOn(itemService, 'deletePhoto').mockReturnValue(of({ item: mockDetail }));

    component.deletePhoto('p1', 0);

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Delete photo 1?',
        confirmLabel: 'Delete',
        destructive: true,
      }),
    );
  });

  it('names each photo and its Delete button by position', async () => {
    const twoPhotos = [mockDetail.photos[0], { id: 'p2', url: 'https://example.com/2.jpg' }];
    const { fixture } = await setup(twoPhotos);
    const host: HTMLElement = fixture.nativeElement;

    const alts = Array.from(host.querySelectorAll('.photo-item img')).map((img) =>
      img.getAttribute('alt'),
    );
    const labels = Array.from(host.querySelectorAll('.photo-item button')).map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(alts).toEqual(['Photo 1 of 2', 'Photo 2 of 2']);
    expect(labels).toEqual(['Delete photo 1', 'Delete photo 2']);
  });

  it('names the listing in the alt text when given its title', async () => {
    const { fixture } = await setup();
    fixture.componentRef.setInput('itemTitle', 'Cordless drill');
    fixture.detectChanges();
    const img = (fixture.nativeElement as HTMLElement).querySelector('.photo-item img');
    expect(img?.getAttribute('alt')).toBe('Cordless drill, photo 1 of 1');
  });

  it('moves focus to the next Delete button after a delete', async () => {
    const twoPhotos = [mockDetail.photos[0], { id: 'p2', url: 'https://example.com/2.jpg' }];
    const { fixture, component, itemService } = await setup(twoPhotos);
    document.body.appendChild(fixture.nativeElement);
    vi.spyOn(itemService, 'deletePhoto').mockReturnValue(
      of({ item: { ...mockDetail, photos: [twoPhotos[1]] } }),
    );

    component.deletePhoto('p1', 0);
    fixture.componentRef.setInput('photos', [twoPhotos[1]]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.activeElement?.getAttribute('aria-label')).toBe('Delete photo 1');
    fixture.nativeElement.remove();
  });

  it('moves focus to Add photo after deleting the last photo', async () => {
    const { fixture, component, itemService } = await setup();
    document.body.appendChild(fixture.nativeElement);
    vi.spyOn(itemService, 'deletePhoto').mockReturnValue(
      of({ item: { ...mockDetail, photos: [] } }),
    );

    component.deletePhoto('p1', 0);
    fixture.componentRef.setInput('photos', []);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.activeElement?.classList.contains('add-photo')).toBe(true);
    fixture.nativeElement.remove();
  });

  it('hides the upload control once at the 5-photo cap', async () => {
    const fivePhotos = Array.from({ length: 5 }, (_, i) => ({
      id: `p${i}`,
      url: `https://example.com/${i}.jpg`,
    }));
    const { fixture } = await setup(fivePhotos);

    const input = fixture.nativeElement.querySelector('input[type="file"]');
    expect(input).toBeNull();
  });

  it('shows the upload control when under the cap', async () => {
    const { fixture } = await setup();

    const input = fixture.nativeElement.querySelector('input[type="file"]');
    expect(input).not.toBeNull();
  });
});
