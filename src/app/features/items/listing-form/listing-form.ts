import {
  Component,
  ElementRef,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { MatButtonModule } from '@angular/material/button';
import { startWith } from 'rxjs';
import { Auth } from '../../../core/services/auth';
import { CATEGORY_LABELS, ItemCategory } from '../../../core/enums/item-category.enum';
import { ItemHandoverMethod } from '../../../core/enums/item-handover-method.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { integerValidator } from '../../../core/utils/number-validators';
import type { CreateItemBody } from '../../../core/interfaces/item.interface';
import { focusFirstInvalid } from '../../../core/utils/focus';

const MAX_PRICE_CZK = 100000;

// The listing fields shared by the create and edit pages; it validates and emits, the page calls the API.
@Component({
  selector: 'app-listing-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatRadioModule,
    MatButtonModule,
  ],
  templateUrl: './listing-form.html',
  styleUrl: './listing-form.scss',
})
export class ListingForm {
  protected readonly categories = Object.values(ItemCategory);
  protected readonly categoryLabels = CATEGORY_LABELS;
  protected readonly ItemHandoverMethod = ItemHandoverMethod;
  protected readonly AppRoutes = AppRoutes;

  // Values to prefill (the edit page passes the loaded listing).
  initialValue = input<CreateItemBody | null>(null);
  submitLabel = input('Create listing');
  submittingLabel = input('Creating…');
  submitting = input(false);
  submitted = output<CreateItemBody>();

  private fb = inject(FormBuilder);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private auth = inject(Auth);
  private destroyRef = inject(DestroyRef);

  form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.maxLength(5000)]],
    category: [null as ItemCategory | null, Validators.required],
    pricePerDayCzk: [
      null as number | null,
      [Validators.required, Validators.min(8), Validators.max(MAX_PRICE_CZK), integerValidator],
    ],
    // In person is the main handover method, so new listings start on it.
    handoverMethod: [
      ItemHandoverMethod.OversizedHazmat as ItemHandoverMethod | null,
      Validators.required,
    ],
    location: ['', [Validators.required, Validators.maxLength(200)]],
    // In person only; hidden (not cleared) for Z-BOX, so switching back keeps it.
    pickupAddress: ['', Validators.maxLength(200)],
  });

  // box_fitting needs a return Z-BOX; say so now rather than at Accept.
  protected readonly showPickupPointHint = signal(false);
  protected readonly isInPerson = signal(true);

  protected handoverInvalid(): boolean {
    const control = this.form.controls.handoverMethod;
    return control.invalid && control.touched;
  }

  constructor() {
    this.form.controls.handoverMethod.valueChanges
      .pipe(startWith(this.form.controls.handoverMethod.value), takeUntilDestroyed(this.destroyRef))
      .subscribe((method) => {
        this.isInPerson.set(method !== ItemHandoverMethod.BoxFitting);
        this.showPickupPointHint.set(
          method === ItemHandoverMethod.BoxFitting &&
            !this.auth.currentUser()?.packetaDefaultPickupPointId,
        );
      });

    effect(() => {
      const initial = this.initialValue();
      if (initial) {
        this.form.setValue({ ...initial, pickupAddress: initial.pickupAddress ?? '' });
      }
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }

    const {
      title,
      description,
      category,
      pricePerDayCzk,
      handoverMethod,
      location,
      pickupAddress,
    } = this.form.getRawValue();

    this.submitted.emit({
      title,
      description,
      category: category!,
      pricePerDayCzk: pricePerDayCzk!,
      handoverMethod: handoverMethod!,
      location,
      // A Z-BOX listing leaves it out, so the saved address stays; an empty string clears it.
      ...(handoverMethod === ItemHandoverMethod.BoxFitting
        ? {}
        : { pickupAddress: pickupAddress.trim() }),
    });
  }
}
