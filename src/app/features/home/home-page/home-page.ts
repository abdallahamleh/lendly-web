import { Component, ElementRef, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { Item } from '../../../core/services/item';
import { CATEGORY_LABELS, ItemCategory } from '../../../core/enums/item-category.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { integerValidator } from '../../../core/utils/number-validators';
import { ratingLabel } from '../../../core/utils/rating';
import type { ItemSearchParams, ItemSummary } from '../../../core/interfaces/item.interface';
import { focusFirstInvalid } from '../../../core/utils/focus';

const PAGE_SIZE = 20;
const LOAD_ERROR_MESSAGE = 'Could not load listings. Please try again.';

@Component({
  selector: 'app-home-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatCardModule,
    MatProgressBarModule,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage implements OnInit {
  protected readonly AppRoutes = AppRoutes;
  protected readonly categories = Object.values(ItemCategory);
  protected readonly categoryLabels = CATEGORY_LABELS;
  protected readonly ratingLabel = ratingLabel;

  private fb = inject(FormBuilder);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private itemService = inject(Item);
  private destroyRef = inject(DestroyRef);

  form = this.fb.nonNullable.group({
    q: [''],
    category: [[] as ItemCategory[]],
    minPrice: [null as number | null, [Validators.min(0), integerValidator]],
    maxPrice: [null as number | null, [Validators.min(0), integerValidator]],
  });

  results = signal<ItemSummary[]>([]);
  total = signal(0);
  loading = signal(false);
  loadErrorMessage = signal<string | null>(null);

  protected readonly hasMore = computed(() => this.results().length < this.total());

  // Every search goes through this Subject so switchMap drops a stale response.
  private readonly search$ = new Subject<ItemSearchParams>();

  // The last submitted filters; "Load more" reuses them, not the unsubmitted form.
  private lastSearchParams: Omit<ItemSearchParams, 'offset'> = { limit: PAGE_SIZE };

  ngOnInit(): void {
    this.search$
      .pipe(
        switchMap((params) =>
          this.itemService.search(params).pipe(
            map((res) => ({ ok: true as const, res, offset: params.offset ?? 0 })),
            catchError(() => of({ ok: false as const })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.loading.set(false);
        if (!result.ok) {
          this.loadErrorMessage.set(LOAD_ERROR_MESSAGE);
          return;
        }
        this.results.set(
          result.offset === 0 ? result.res.items : [...this.results(), ...result.res.items],
        );
        this.total.set(result.res.total);
      });

    this.lastSearchParams = this.buildParamsFromForm();
    this.runSearch(0);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement);
      return;
    }

    this.lastSearchParams = this.buildParamsFromForm();
    this.runSearch(0);
  }

  loadMore(): void {
    if (this.loading()) return;
    this.runSearch(this.results().length);
  }

  // Repeats the search that failed: the first page, or the next one after "Load more".
  retry(): void {
    this.runSearch(this.results().length);
  }

  private buildParamsFromForm(): Omit<ItemSearchParams, 'offset'> {
    const { q, category, minPrice, maxPrice } = this.form.getRawValue();
    const trimmedQ = q.trim();

    return {
      q: trimmedQ || undefined,
      category: category.length > 0 ? category : undefined,
      minPrice: minPrice ?? undefined,
      maxPrice: maxPrice ?? undefined,
      limit: PAGE_SIZE,
    };
  }

  private runSearch(offset: number): void {
    this.loading.set(true);
    this.loadErrorMessage.set(null);
    this.search$.next({ ...this.lastSearchParams, offset });
  }
}
