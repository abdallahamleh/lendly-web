import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Alert } from './alert';
import { AlertType } from '../enums/alert-type.enum';

describe('Alert', () => {
  let service: Alert;
  let snackBar: MatSnackBar;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Alert);
    snackBar = TestBed.inject(MatSnackBar);
  });

  it('opens a snack bar centered at the top with the given message', () => {
    const openSpy = vi.spyOn(snackBar, 'open');

    service.show('Details updated', AlertType.Success);

    expect(openSpy).toHaveBeenCalledWith(
      'Details updated',
      undefined,
      expect.objectContaining({
        horizontalPosition: 'center',
        verticalPosition: 'top',
      }),
    );
  });

  it('closes success and info alerts after 10 seconds, without an action', () => {
    const openSpy = vi.spyOn(snackBar, 'open');

    service.show('Saved', AlertType.Success);
    service.show('FYI', AlertType.Info);

    expect(openSpy).toHaveBeenNthCalledWith(
      1,
      'Saved',
      undefined,
      expect.objectContaining({ duration: 10000 }),
    );
    expect(openSpy).toHaveBeenNthCalledWith(
      2,
      'FYI',
      undefined,
      expect.objectContaining({ duration: 10000 }),
    );
  });

  it('keeps errors and warnings open until dismissed', () => {
    const openSpy = vi.spyOn(snackBar, 'open');

    service.show('Failed', AlertType.Error);
    service.show('Careful', AlertType.Warning);

    expect(openSpy.mock.calls[0][2]?.duration).toBeUndefined();
    expect(openSpy.mock.calls[1][2]?.duration).toBeUndefined();
  });

  it('tags the panel with a class matching the alert type', () => {
    const openSpy = vi.spyOn(snackBar, 'open');

    service.show('Something went wrong', AlertType.Error);

    expect(openSpy).toHaveBeenCalledWith(
      'Something went wrong',
      'Dismiss',
      expect.objectContaining({ panelClass: ['alert-error'] }),
    );
  });

  it('announces errors assertively and everything else politely', () => {
    const openSpy = vi.spyOn(snackBar, 'open');

    service.show('Failed', AlertType.Error);
    service.show('Heads up', AlertType.Warning);
    service.show('Saved', AlertType.Success);

    expect(openSpy.mock.calls.map((call) => call[2]?.politeness)).toEqual([
      'assertive',
      'polite',
      'polite',
    ]);
  });

  it('tags warnings distinctly from errors and success', () => {
    const openSpy = vi.spyOn(snackBar, 'open');

    service.show('Heads up', AlertType.Warning);

    expect(openSpy).toHaveBeenCalledWith(
      'Heads up',
      'Dismiss',
      expect.objectContaining({ panelClass: ['alert-warning'] }),
    );
  });
});
