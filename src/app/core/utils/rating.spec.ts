import { ratingLabel, reviewCount } from './rating';

describe('rating', () => {
  it('reviewCount() uses the singular for one review', () => {
    expect(reviewCount(1)).toBe('1 review');
    expect(reviewCount(12)).toBe('12 reviews');
  });

  it('ratingLabel() spells the summary out for screen readers', () => {
    expect(ratingLabel(4.5, 12)).toBe('Rated 4.5 out of 5, 12 reviews');
    expect(ratingLabel(5, 1)).toBe('Rated 5.0 out of 5, 1 review');
  });
});
