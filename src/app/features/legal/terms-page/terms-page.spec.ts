import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TermsPage } from './terms-page';

describe('TermsPage', () => {
  async function render(): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [TermsPage],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(TermsPage);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('has a Terms section and a Privacy section', async () => {
    const el = await render();
    expect(el.querySelector('section#terms h2')?.textContent).toContain('Terms');
    expect(el.querySelector('section#privacy h2')?.textContent).toContain('Privacy');
  });

  it.each([
    'No canceling after handover',
    'Returning early is not refunded',
    'charged at handover',
    'not refunded',
    'collect the returned parcel',
    'not an insurer',
    'within 5 days of payment',
    'pickup day is a preference',
  ])('states the clause: %s', async (fragment) => {
    const el = await render();
    expect(el.querySelector('section#terms')?.textContent).toContain(fragment);
  });

  it('says what data is stored and why', async () => {
    const el = await render();
    const privacy = el.querySelector('section#privacy')?.textContent ?? '';
    expect(privacy).toContain('What we store');
    expect(privacy).toContain('Why');
  });

  it('lists Google among the services data is shared with', async () => {
    const el = await render();
    const privacy = el.querySelector('section#privacy')?.textContent ?? '';
    expect(privacy).toContain('Google if you sign in with Google');
  });

  it('discloses that Google Fonts sees the visitor IP address', async () => {
    const el = await render();
    const privacy = el.querySelector('section#privacy')?.textContent ?? '';
    expect(privacy).toContain('Google Fonts');
    expect(privacy).toContain('IP address');
  });
});
