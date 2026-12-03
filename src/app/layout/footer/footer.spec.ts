import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Footer } from './footer';

describe('Footer', () => {
  it('reads "© 2026 Lendly · Terms & Privacy · Brno" and links to /terms', async () => {
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();

    const footer: HTMLElement = fixture.nativeElement.querySelector('footer');
    expect(footer.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '© 2026 Lendly · Terms & Privacy · Brno',
    );
    expect(footer.querySelector('a')?.getAttribute('href')).toBe('/terms');
  });
});
