import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MatDialog } from '@angular/material/dialog';
import { Confirm } from './confirm';
import type { ConfirmDialogData } from '../../core/interfaces/confirm-dialog.interface';

describe('Confirm', () => {
  const data = { title: 'Delete photo?', message: 'Delete this photo?', confirmLabel: 'Delete' };

  async function setup(dialogData: ConfirmDialogData = data) {
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const results: boolean[] = [];
    TestBed.inject(Confirm)
      .ask(dialogData)
      .subscribe((r) => results.push(r));
    await TestBed.inject(ApplicationRef).whenStable();
    const buttons = Array.from(overlay.querySelectorAll('button'));
    return { overlay, buttons, results };
  }

  afterEach(() => TestBed.inject(MatDialog).closeAll());

  it('opens the confirm dialog with the given data', async () => {
    const { overlay, buttons } = await setup();
    expect(overlay.querySelector('app-confirm-dialog')).not.toBeNull();
    expect(overlay.textContent).toContain('Delete photo?');
    expect(overlay.textContent).toContain('Delete this photo?');
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Cancel', 'Delete']);
  });

  it('uses the dialog role for a plain confirm', async () => {
    const { overlay } = await setup();
    expect(overlay.querySelector('mat-dialog-container')?.getAttribute('role')).toBe('dialog');
  });

  it('uses the alertdialog role for a destructive confirm', async () => {
    const { overlay } = await setup({ ...data, destructive: true });
    expect(overlay.querySelector('mat-dialog-container')?.getAttribute('role')).toBe('alertdialog');
  });

  it('emits true when the confirm button is clicked', async () => {
    const { buttons, results } = await setup();
    buttons[1].click();
    await vi.waitFor(() => expect(results).toEqual([true]));
  });

  it('emits false when the cancel button is clicked', async () => {
    const { buttons, results } = await setup();
    buttons[0].click();
    await vi.waitFor(() => expect(results).toEqual([false]));
  });

  it('emits false when the dialog is dismissed without a choice (Escape / backdrop)', async () => {
    const { results } = await setup();
    TestBed.inject(MatDialog).openDialogs[0].close();
    await vi.waitFor(() => expect(results).toEqual([false]));
  });
});
