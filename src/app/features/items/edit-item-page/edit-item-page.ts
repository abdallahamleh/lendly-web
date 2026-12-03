import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Item } from '../../../core/services/item';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { RETIRE_CONFIRM } from '../retire-confirm';
import { ItemPhotos } from '../item-photos/item-photos';
import { ListingForm } from '../listing-form/listing-form';
import type { CreateItemBody, ItemDetail } from '../../../core/interfaces/item.interface';

const SAVE_GENERIC_ERROR = 'Could not save your changes. Please try again.';

@Component({
  selector: 'app-edit-item-page',
  imports: [MatButtonModule, MatCardModule, ItemPhotos, ListingForm],
  templateUrl: './edit-item-page.html',
  styleUrl: './edit-item-page.scss',
})
export class EditItemPage implements OnInit {
  protected readonly ItemStatus = ItemStatus;
  protected readonly ItemAvailability = ItemAvailability;

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private itemService = inject(Item);
  private auth = inject(Auth);
  private alert = inject(Alert);
  private confirmDialog = inject(Confirm);

  private itemId = this.route.snapshot.paramMap.get('id') ?? '';

  item = signal<ItemDetail | null>(null);
  loadErrorMessage = signal<string | null>(null);
  submitting = signal(false);
  retiring = signal(false);

  protected readonly isOwner = computed(
    () => this.auth.currentUser()?.id === this.item()?.lenderId,
  );

  // Set once when the listing loads. Later item() updates (saves, photo
  // changes) must not overwrite what the lender is typing in the form.
  protected readonly initialValue = signal<CreateItemBody | null>(null);

  ngOnInit(): void {
    this.itemService.getById(this.itemId).subscribe({
      next: (res) => {
        this.item.set(res.item);
        this.initialValue.set({
          title: res.item.title,
          description: res.item.description,
          category: res.item.category,
          pricePerDayCzk: res.item.pricePerDayCzk,
          handoverMethod: res.item.handoverMethod,
          location: res.item.location,
          pickupAddress: res.item.pickupAddress ?? '',
        });
      },
      error: () => this.loadErrorMessage.set('This listing could not be loaded.'),
    });
  }

  submit(value: CreateItemBody): void {
    this.submitting.set(true);

    this.itemService.update(this.itemId, value).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.item.set(res.item);
        this.alert.show('Listing updated', AlertType.Success);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        // Shows the API's message when there is one.
        this.alert.show(apiErrorMessage(err, SAVE_GENERIC_ERROR), AlertType.Error);
      },
    });
  }

  retire(): void {
    this.confirmDialog.ask(RETIRE_CONFIRM).subscribe((confirmed) => {
      if (!confirmed) return;
      this.retiring.set(true);
      this.itemService.retire(this.itemId).subscribe({
        next: () => this.router.navigate(['/', AppRoutes.MyListings]),
        error: (err: unknown) => {
          this.retiring.set(false);
          this.alert.show(
            apiErrorMessage(err, 'Could not retire this listing. Please try again.'),
            AlertType.Error,
          );
        },
      });
    });
  }
}
