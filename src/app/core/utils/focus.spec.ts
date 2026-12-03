import { focusElement, focusFirstInvalid } from './focus';

describe('focus helpers', () => {
  let root: HTMLElement;

  beforeEach(() => {
    root = document.createElement('div');
    document.body.appendChild(root);
  });

  afterEach(() => root.remove());

  describe('focusElement', () => {
    it('focuses a heading without making it a Tab stop', () => {
      root.innerHTML = '<h1>Title</h1>';
      const h1 = root.querySelector('h1')!;
      focusElement(h1);
      expect(document.activeElement).toBe(h1);
      expect(h1.getAttribute('tabindex')).toBe('-1');
    });

    it('keeps an existing tabindex', () => {
      root.innerHTML = '<main tabindex="-1"></main>';
      const main = root.querySelector('main')!;
      focusElement(main);
      expect(document.activeElement).toBe(main);
    });

    it('does nothing for a missing element', () => {
      expect(() => focusElement(null)).not.toThrow();
    });
  });

  describe('focusFirstInvalid', () => {
    it('focuses the first invalid control in document order', () => {
      root.innerHTML = `
        <form class="ng-invalid">
          <input formControlName="a" class="ng-valid" />
          <input formControlName="b" class="ng-invalid" />
          <input formControlName="c" class="ng-invalid" />
        </form>`;
      focusFirstInvalid(root);
      expect(document.activeElement).toBe(root.querySelector('[formControlName="b"]'));
    });

    it('focuses the first input inside an invalid host that is not focusable itself', () => {
      root.innerHTML = `
        <div formControlName="choice" class="ng-invalid">
          <input type="radio" name="x" id="first" />
          <input type="radio" name="x" />
        </div>`;
      focusFirstInvalid(root);
      expect(document.activeElement).toBe(root.querySelector('#first'));
    });

    it('leaves focus alone when nothing is invalid', () => {
      root.innerHTML = '<input formControlName="a" class="ng-valid" /><button>Go</button>';
      const button = root.querySelector('button')!;
      button.focus();
      focusFirstInvalid(root);
      expect(document.activeElement).toBe(button);
    });
  });
});
