import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { Item } from '../../../core/services/item';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { ApiErrorCode } from '../../../core/enums/api-error-code.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { ListingForm } from '../listing-form/listing-form';
import type { CreateItemBody } from '../../../core/interfaces/item.interface';

@Component({
  selector: 'app-create-item-page',
  imports: [MatCardModule, ListingForm],
  templateUrl: './create-item-page.html',
  styleUrl: './create-item-page.scss',
})
export class CreateItemPage {
  private itemService = inject(Item);
  private router = inject(Router);
  private alert = inject(Alert);

  submitting = signal(false);

  submit(value: CreateItemBody): void {
    this.submitting.set(true);

    this.itemService.create(value).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.alert.show('Listing created — add photos below.', AlertType.Success);
        this.router.navigate(['/', AppRoutes.Items, res.item.id, 'edit'], { replaceUrl: true });
      },
      error: (err: unknown) => {
        this.submitting.set(false);

        // Payouts can be disabled after the guard ran: send the lender to finish onboarding.
        if (
          err instanceof HttpErrorResponse &&
          err.status === 403 &&
          err.error?.code === ApiErrorCode.ConnectRequired
        ) {
          this.router.navigate(['/', AppRoutes.Connect]);
          return;
        }

        this.alert.show(
          apiErrorMessage(
            err,
            'Could not create this listing. Please check the fields and try again.',
          ),
          AlertType.Error,
        );
      },
    });
  }
}
