import { TestBed } from '@angular/core/testing';
import { StarRating } from './star-rating';

describe('StarRating', () => {
  async function render(inputs: { value?: number | null; editable?: boolean }) {
    await TestBed.configureTestingModule({ imports: [StarRating] }).compileComponents();
    const fixture = TestBed.createComponent(StarRating);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const filled = () => el.querySelectorAll('.star-rating__star--filled').length;
    const radios = () => Array.from(el.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    return { fixture, el, filled, radios };
  }

  it('display: shows the rating as filled stars with an accessible label', async () => {
    const { el, filled, radios } = await render({ value: 4 });
    expect(el.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('4 out of 5 stars');
    expect(filled()).toBe(4);
    expect(radios()).toHaveLength(0);
  });

  it('display: rounds an average to whole stars but keeps one decimal in the label', async () => {
    const { el, filled } = await render({ value: 4.46 });
    expect(el.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('4.5 out of 5 stars');
    expect(filled()).toBe(4);
  });

  it('input: a radio group of 5 labeled stars; a click picks the value', async () => {
    const { fixture, el, radios, filled } = await render({ editable: true });
    expect(el.querySelector('[role="radiogroup"]')?.getAttribute('aria-required')).toBe('true');
    expect(radios().map((r) => r.getAttribute('aria-label'))).toEqual([
      '1 star',
      '2 stars',
      '3 stars',
      '4 stars',
      '5 stars',
    ]);
    // Before a pick, only the first star is a Tab stop.
    expect(radios().map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1]);

    radios()[2].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toBe(3);
    expect(radios()[2].getAttribute('aria-checked')).toBe('true');
    expect(radios().map((r) => r.tabIndex)).toEqual([-1, -1, 0, -1, -1]);
    expect(filled()).toBe(3);
  });

  it('input: the arrow keys, Home and End move the selection and the focus', async () => {
    const { fixture, el, radios } = await render({ value: 3, editable: true });
    const group = el.querySelector('[role="radiogroup"]')!;
    const press = (key: string) => {
      group.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      fixture.detectChanges();
    };

    press('ArrowRight');
    expect(fixture.componentInstance.value()).toBe(4);
    expect(document.activeElement).toBe(radios()[3]);
    press('ArrowLeft');
    press('ArrowDown');
    expect(fixture.componentInstance.value()).toBe(2);
    press('End');
    press('ArrowUp');
    expect(fixture.componentInstance.value()).toBe(5);
    press('Home');
    press('ArrowLeft');
    expect(fixture.componentInstance.value()).toBe(1);
    expect(document.activeElement).toBe(radios()[0]);
  });
});
