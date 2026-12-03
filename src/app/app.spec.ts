import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';

@Component({ template: '<h1>Page A</h1><button id="in-a">Go</button>' })
class PageA {}

@Component({ template: '<h1>Page B</h1>' })
class PageB {}

@Component({ template: '<p>No heading</p>' })
class PageNoHeading {}

// Like a page that loads its data first: the h1 renders only once `loaded` is set.
@Component({ template: '@if (loaded()) { <h1>Loaded</h1> } @else { <p>Loading</p> }' })
class PageLateHeading {
  static instance?: PageLateHeading;
  loaded = signal(false);
  constructor() {
    PageLateHeading.instance = this;
  }
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([
          { path: 'a', component: PageA },
          { path: 'b', component: PageB },
          { path: 'plain', component: PageNoHeading },
          { path: 'late', component: PageLateHeading },
        ]),
      ],
    }).compileComponents();
  });

  async function start(url: string) {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    await fixture.whenStable();
    const navigate = async (next: string) => {
      await router.navigateByUrl(next);
      await fixture.whenStable();
    };
    return { fixture, el: fixture.nativeElement as HTMLElement, navigate };
  }

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('leaves focus alone on the first page load', async () => {
    const { el } = await start('/a');
    expect(el.contains(document.activeElement)).toBe(false);
  });

  it("moves focus to the new page's h1 after a navigation", async () => {
    const { el, navigate } = await start('/a');
    await navigate('/b');
    const h1 = el.querySelector('main h1') as HTMLElement;
    expect(h1.textContent).toBe('Page B');
    expect(document.activeElement).toBe(h1);
    expect(h1.getAttribute('tabindex')).toBe('-1');
  });

  it('falls back to <main> when the page has no h1', async () => {
    const { el, navigate } = await start('/a');
    await navigate('/plain');
    expect(document.activeElement).toBe(el.querySelector('main'));
  });

  it('moves focus to an h1 that renders after the data loads', async () => {
    const { fixture, el, navigate } = await start('/a');
    await navigate('/late');
    expect(document.activeElement).toBe(el.querySelector('main'));
    PageLateHeading.instance!.loaded.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(el.querySelector('main h1'));
  });

  it('leaves focus alone if the user moved it before the late h1 appears', async () => {
    const { fixture, el, navigate } = await start('/a');
    await navigate('/late');
    const skip = el.querySelector('.skip-link') as HTMLElement;
    skip.focus();
    PageLateHeading.instance!.loaded.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(skip);
  });

  it('keeps focus when only the query string changes', async () => {
    const { el, navigate } = await start('/a');
    const button = el.querySelector('#in-a') as HTMLElement;
    button.focus();
    await navigate('/a?x=1');
    expect(document.activeElement).toBe(button);
  });

  it('the skip link moves focus to <main>', async () => {
    const { fixture, el } = await start('/a');
    (el.querySelector('.skip-link') as HTMLElement).click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(el.querySelector('main'));
  });
});
