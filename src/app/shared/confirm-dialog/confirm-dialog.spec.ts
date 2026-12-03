import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ConfirmDialog } from './confirm-dialog';
import type { ConfirmDialogData } from '../../core/interfaces/confirm-dialog.interface';

describe('ConfirmDialog', () => {
  async function render(data: ConfirmDialogData) {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const buttons = Array.from(el.querySelectorAll('button'));
    return {
      el,
      buttons,
      ref: TestBed.inject(MatDialogRef) as unknown as { close: ReturnType<typeof vi.fn> },
    };
  }

  const base = {
    title: 'Retire listing?',
    message: 'Retire this listing?',
    confirmLabel: 'Retire',
  };

  it('shows the title, message and confirm label, with "Cancel" as the default cancel label', async () => {
    const { el, buttons } = await render(base);
    expect(el.querySelector('h2')?.textContent).toContain('Retire listing?');
    expect(el.textContent).toContain('Retire this listing?');
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Cancel', 'Retire']);
  });

  it('uses a custom cancel label when given', async () => {
    const { buttons } = await render({ ...base, cancelLabel: 'Keep it' });
    expect(buttons[0].textContent?.trim()).toBe('Keep it');
  });

  it('marks the confirm button as destructive only when asked', async () => {
    const plain = await render(base);
    expect(plain.buttons[1].classList).not.toContain('confirm-dialog__confirm--destructive');
    TestBed.resetTestingModule();
    const destructive = await render({ ...base, destructive: true });
    expect(destructive.buttons[1].classList).toContain('confirm-dialog__confirm--destructive');
  });

  it('puts initial focus on the confirm button, or on Cancel when destructive', async () => {
    const plain = await render(base);
    expect(plain.buttons[1].hasAttribute('cdkFocusInitial')).toBe(true);
    expect(plain.buttons[0].hasAttribute('cdkFocusInitial')).toBe(false);
    TestBed.resetTestingModule();
    const destructive = await render({ ...base, destructive: true });
    expect(destructive.buttons[0].hasAttribute('cdkFocusInitial')).toBe(true);
    expect(destructive.buttons[1].hasAttribute('cdkFocusInitial')).toBe(false);
  });

  it('closes with true on confirm and false on cancel', async () => {
    const { buttons, ref } = await render(base);
    buttons[1].click();
    expect(ref.close).toHaveBeenLastCalledWith(true);
    buttons[0].click();
    expect(ref.close).toHaveBeenLastCalledWith(false);
  });
});
