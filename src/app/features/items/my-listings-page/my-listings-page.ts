import {
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Observable, filter, finalize } from 'rxjs';
import { Item } from '../../../core/services/item';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { ItemStatus } from '../../../core/enums/item-status.enum';
import { ItemAvailability } from '../../../core/enums/item-availability.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { outLabel } from '../../../core/utils/out-label';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { RETIRE_CONFIRM } from '../retire-confirm';
import type { ItemSummary } from '../../../core/interfaces/item.interface';
import type { ConfirmDialogData } from '../../../core/interfaces/confirm-dialog.interface';

const PAUSE_CONFIRM: ConfirmDialogData = {
  title: 'Pause listing?',
  message: 'Pause this listing? It disappears from search and any pending requests are declined.',
  confirmLabel: 'Pause',
};

@Component({
  selector: 'app-my-listings-page',
  imports: [RouterLink, MatCardModule, MatButtonModule, MatProgressBarModule],
  templateUrl: './my-listings-page.html',
  styleUrl: './my-listings-page.scss',
})
export class MyListingsPage implements OnInit {
  protected readonly AppRoutes = AppRoutes;
  protected readonly ItemStatus = ItemStatus;
  protected readonly ItemAvailability = ItemAvailability;
  protected readonly outLabel = outLabel;

  private itemService = inject(Item);
  private alert = inject(Alert);
  private confirmDialog = inject(Confirm);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);

  items = signal<ItemSummary[]>([]);
  loading = signal(true);
  loadErrorMessage = signal<string | null>(null);
  busyId = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  // `refocus`: after an action, the listing whose button (else title) gets focus once the list
  // shows the new state.
  load(refocus?: { id: string; toggle: boolean }): void {
    this.loading.set(true);
    this.loadErrorMessage.set(null);
    this.itemService.getMine().subscribe({
      next: (res) => {
        this.items.set(res.items);
        this.loading.set(false);
        if (refocus) this.refocusListing(refocus.id, refocus.toggle);
      },
      error: () => {
        this.items.set([]);
        this.loadErrorMessage.set('Could not load your listings. Please try again.');
        this.loading.set(false);
      },
    });
  }

  pause(id: string): void {
    this.confirmDialog
      .ask(PAUSE_CONFIRM)
      .pipe(filter(Boolean))
      .subscribe(() => this.runAction(id, this.itemService.pause(id), 'pause', true));
  }

  resume(id: string): void {
    this.runAction(id, this.itemService.resume(id), 'resume', true);
  }

  retire(id: string): void {
    this.confirmDialog
      .ask(RETIRE_CONFIRM)
      .pipe(filter(Boolean))
      .subscribe(() => this.runAction(id, this.itemService.retire(id), 'retire', false));
  }

  // Either way the list reloads, so it shows the listing's real status. The button that was
  // pressed is swapped or removed, so focus goes to the listing's Pause/Resume button or title.
  private runAction(
    id: string,
    request: Observable<unknown>,
    verb: string,
    refocusToggle: boolean,
  ): void {
    this.busyId.set(id);
    request
      .pipe(
        finalize(() => {
          this.busyId.set(null);
          this.load({ id, toggle: refocusToggle });
        }),
      )
      .subscribe({
        error: (err: unknown) =>
          this.alert.show(
            apiErrorMessage(err, `Could not ${verb} this listing. Please try again.`),
            AlertType.Error,
          ),
      });
  }

  private refocusListing(id: string, toggle: boolean): void {
    afterNextRender(
      () => {
        const host = this.host.nativeElement;
        const button = toggle ? host.querySelector<HTMLElement>(`[data-toggle-for="${id}"]`) : null;
        (button ?? host.querySelector<HTMLElement>(`[data-title-for="${id}"]`))?.focus();
      },
      { injector: this.injector },
    );
  }
}
