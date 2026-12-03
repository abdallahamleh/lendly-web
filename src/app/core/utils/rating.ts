/** `1 review` / `12 reviews`. */
export function reviewCount(count: number): string {
  return count === 1 ? '1 review' : `${count} reviews`;
}

/** The screen-reader text for a listing's "★ 4.5 · 12 reviews" summary. */
export function ratingLabel(average: number | null, count: number): string {
  return `Rated ${(average ?? 0).toFixed(1)} out of 5, ${reviewCount(count)}`;
}
