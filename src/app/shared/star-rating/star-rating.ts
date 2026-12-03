import { Component, ElementRef, computed, input, model, viewChildren } from '@angular/core';

const MAX_STARS = 5;
const STARS = Array.from({ length: MAX_STARS }, (_, i) => i + 1);

// Five stars. Read-only by default (rounded; the aria-label keeps one decimal).
// With `editable`, a radio group: click, arrow keys, Home and End.
@Component({
  selector: 'app-star-rating',
  templateUrl: './star-rating.html',
  styleUrl: './star-rating.scss',
})
export class StarRating {
  value = model<number | null>(null);
  editable = input(false);
  // The radio group's accessible name.
  label = input('Rating');

  protected readonly stars = STARS;
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('starButton');

  protected readonly filled = computed(() => Math.round(this.value() ?? 0));
  protected readonly ariaLabel = computed(
    () => `${Number((this.value() ?? 0).toFixed(1))} out of ${MAX_STARS} stars`,
  );

  protected starLabel(star: number): string {
    return star === 1 ? '1 star' : `${star} stars`;
  }

  // Roving tabindex: only the picked star (or the first, before a pick) is a Tab stop.
  protected tabIndex(star: number): number {
    return star === (this.value() ?? 1) ? 0 : -1;
  }

  protected select(star: number): void {
    this.value.set(star);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const current = this.value() ?? 0;
    const next: Record<string, number> = {
      ArrowRight: Math.min(current + 1, MAX_STARS),
      ArrowUp: Math.min(current + 1, MAX_STARS),
      ArrowLeft: Math.max(current - 1, 1),
      ArrowDown: Math.max(current - 1, 1),
      Home: 1,
      End: MAX_STARS,
    };
    const star = next[event.key];
    if (star === undefined) return;
    event.preventDefault();
    this.select(star);
    this.buttons()[star - 1]?.nativeElement.focus();
  }
}
