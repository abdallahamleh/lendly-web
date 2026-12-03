// Focuses an element that isn't a Tab stop (a heading or <main>) without adding one.
export function focusElement(element: HTMLElement | null | undefined): void {
  if (!element) return;
  if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '-1');
  element.focus();
}

// After an invalid submit: focuses the first invalid form control inside `root`.
// Hosts that aren't focusable themselves (radio group, checkbox) focus their first input.
export function focusFirstInvalid(root: HTMLElement | null | undefined): void {
  const invalid = root?.querySelector<HTMLElement>(
    '[formControlName].ng-invalid, [formControl].ng-invalid',
  );
  if (!invalid) return;
  const target = invalid.matches('input, textarea, select, [tabindex]')
    ? invalid
    : invalid.querySelector<HTMLElement>('input, textarea, select, [tabindex]');
  target?.focus();
}
