import { Component, ElementRef, Injector, afterNextRender, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { NavBar } from './layout/nav-bar/nav-bar';
import { Footer } from './layout/footer/footer';
import { focusElement } from './core/utils/focus';

// How long after a navigation a late-rendered h1 still takes focus.
const LATE_HEADING_WAIT_MS = 10_000;

@Component({
  imports: [RouterOutlet, NavBar, Footer],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  host: { '(window:pageshow)': 'onPageShow($event)' },
})
export class App {
  private router = inject(Router);
  private injector = inject(Injector);
  private main = viewChild.required<ElementRef<HTMLElement>>('main');
  private lateHeading?: MutationObserver;

  constructor() {
    // After an in-app page change, move focus to the new page's h1 (else <main>) so screen
    // readers announce it. The first load and query-only changes (same page) keep focus.
    let lastPath: string | null = null;
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        const path = this.pathOf(event.urlAfterRedirects);
        const changed = lastPath !== null && path !== lastPath;
        lastPath = path;
        if (changed) afterNextRender(() => this.focusPage(), { injector: this.injector });
      });
  }

  onPageShow(event: PageTransitionEvent): void {
    if (event.persisted) location.reload();
  }

  protected skipToMain(event: Event): void {
    event.preventDefault();
    focusElement(this.main().nativeElement);
  }

  private focusPage(): void {
    this.lateHeading?.disconnect();
    const main = this.main().nativeElement;
    const heading = main.querySelector<HTMLElement>('h1');
    if (heading) {
      focusElement(heading);
      return;
    }
    // Pages that load their data first render the h1 later: focus <main> now, then move to
    // the h1 when it appears, unless the user has already moved focus elsewhere.
    focusElement(main);
    const observer = new MutationObserver(() => {
      const late = main.querySelector<HTMLElement>('h1');
      if (!late) return;
      observer.disconnect();
      if (document.activeElement === main) focusElement(late);
    });
    observer.observe(main, { childList: true, subtree: true });
    this.lateHeading = observer;
    setTimeout(() => observer.disconnect(), LATE_HEADING_WAIT_MS);
  }

  private pathOf(url: string): string {
    const tree = this.router.parseUrl(url);
    tree.queryParams = {};
    tree.fragment = null;
    return this.router.serializeUrl(tree);
  }
}
