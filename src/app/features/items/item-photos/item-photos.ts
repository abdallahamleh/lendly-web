import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Item } from '../../../core/services/item';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import type { ItemDetail } from '../../../core/interfaces/item.interface';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

@Component({
  selector: 'app-item-photos',
  imports: [MatButtonModule],
  templateUrl: './item-photos.html',
  styleUrl: './item-photos.scss',
})
export class ItemPhotos {
  protected readonly maxPhotos = 5;

  private itemService = inject(Item);
  private alert = inject(Alert);
  private confirmDialog = inject(Confirm);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);

  itemId = input.required<string>();
  photos = input.required<{ id: string; url: string }[]>();
  // Names the listing in each photo's alt text.
  itemTitle = input('');
  itemUpdated = output<ItemDetail>();

  uploading = signal(false);
  deleting = signal(false);

  onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;

    if (file.size > MAX_PHOTO_BYTES || !ALLOWED_PHOTO_TYPES.includes(file.type)) {
      this.alert.show('Photo must be a JPEG, PNG, or WebP under 10 MB.', AlertType.Error);
      inputEl.value = '';
      return;
    }

    this.uploading.set(true);
    this.itemService.uploadPhoto(this.itemId(), file).subscribe({
      next: (res) => {
        this.uploading.set(false);
        inputEl.value = '';
        this.itemUpdated.emit(res.item);
      },
      error: (err: unknown) => {
        this.uploading.set(false);
        inputEl.value = '';
        this.alert.show(
          apiErrorMessage(err, 'Could not upload this photo. Please try again.'),
          AlertType.Error,
        );
      },
    });
  }

  deletePhoto(photoId: string, index: number): void {
    this.confirmDialog
      .ask({
        title: 'Delete photo?',
        message: `Delete photo ${index + 1}?`,
        confirmLabel: 'Delete',
        destructive: true,
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.deleting.set(true);
        this.itemService.deletePhoto(this.itemId(), photoId).subscribe({
          next: (res) => {
            this.deleting.set(false);
            this.itemUpdated.emit(res.item);
            this.focusAfterDelete(index);
          },
          error: (err: unknown) => {
            this.deleting.set(false);
            this.alert.show(
              apiErrorMessage(err, 'Could not delete this photo. Please try again.'),
              AlertType.Error,
            );
          },
        });
      });
  }

  // The deleted button is gone: focus the photo that took its place, else the last one, else Add photo.
  private focusAfterDelete(index: number): void {
    afterNextRender(
      () => {
        const host = this.host.nativeElement;
        const deleteButtons = host.querySelectorAll<HTMLButtonElement>('.photo-item button');
        const target =
          deleteButtons[Math.min(index, deleteButtons.length - 1)] ??
          host.querySelector<HTMLButtonElement>('.add-photo');
        target?.focus();
      },
      { injector: this.injector },
    );
  }
}
