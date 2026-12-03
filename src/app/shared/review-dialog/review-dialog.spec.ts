import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NEVER, of, throwError } from 'rxjs';
import { ReviewDialog } from './review-dialog';
import { Booking } from '../../core/services/booking';
import { Alert } from '../../core/services/alert';
import { AlertType } from '../../core/enums/alert-type.enum';
import type { PublicBooking } from '../../core/interfaces/booking.interface';

describe('ReviewDialog', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [ReviewDialog],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MAT_DIALOG_DATA, useValue: { bookingId: 'b1', itemTitle: 'Drill' } },
        { provide: MatDialogRef, useValue: { close: vi.fn(), disableClose: false } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ReviewDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const button = (label: string) =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('mat-dialog-actions button')).find(
        (b) => b.textContent?.trim() === label,
      )!;
    const pickStars = (n: number) => {
      el.querySelectorAll<HTMLButtonElement>('[role="radio"]')[n - 1].click();
      fixture.detectChanges();
    };
    const type = (text: string) => {
      const textarea = el.querySelector('textarea')!;
      textarea.value = text;
      textarea.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return {
      fixture,
      el,
      button,
      pickStars,
      type,
      bookingService: TestBed.inject(Booking),
      alertSpy: vi.spyOn(TestBed.inject(Alert), 'show'),
      ref: TestBed.inject(MatDialogRef) as unknown as {
        close: ReturnType<typeof vi.fn>;
        disableClose: boolean;
      },
    };
  }

  it('requires a rating: Submit is disabled until a star is picked', async () => {
    const { el, button, pickStars } = await render();
    expect(button('Submit').disabled).toBe(true);
    expect(button('Submit').getAttribute('aria-describedby')).toBe('review-rating-hint');
    expect(el.querySelector('#review-rating-hint')?.textContent).toBe('Choose a rating to submit.');
    pickStars(4);
    expect(button('Submit').disabled).toBe(false);
    expect(button('Submit').getAttribute('aria-describedby')).toBeNull();
    expect(el.querySelector('#review-rating-hint')).toBeNull();
  });

  it('counts the comment characters against the 500 limit', async () => {
    const { el, type } = await render();
    expect(el.querySelector('mat-hint')?.textContent?.trim()).toBe('0 / 500');
    expect(el.querySelector('textarea')?.getAttribute('maxlength')).toBe('500');
    type('Great drill');
    expect(el.querySelector('mat-hint')?.textContent?.trim()).toBe('11 / 500');
  });

  it('submits the rating and trimmed comment, then closes with the updated booking', async () => {
    const { button, pickStars, type, bookingService, ref } = await render();
    const updated = { id: 'b1' } as PublicBooking;
    const spy = vi.spyOn(bookingService, 'review').mockReturnValue(of({ booking: updated }));
    pickStars(5);
    type('  Worked well  ');
    button('Submit').click();
    expect(spy).toHaveBeenCalledWith('b1', 5, 'Worked well');
    expect(ref.close).toHaveBeenCalledWith(updated);
  });

  it('sends no comment when it is left blank, and shows a submitting state', async () => {
    const { fixture, button, pickStars, type, bookingService, ref } = await render();
    const spy = vi.spyOn(bookingService, 'review').mockReturnValue(NEVER);
    pickStars(3);
    type('   ');
    button('Submit').click();
    fixture.detectChanges();
    expect(spy).toHaveBeenCalledWith('b1', 3, undefined);
    expect(button('Sending…').disabled).toBe(true);
    expect(button('Cancel').disabled).toBe(true);
    expect(ref.disableClose).toBe(true);
    // A second Submit while sending does nothing.
    fixture.componentInstance.submit();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('Cancel closes without a result and sends nothing', async () => {
    const { button, bookingService, ref } = await render();
    const spy = vi.spyOn(bookingService, 'review');
    button('Cancel').click();
    expect(ref.close).toHaveBeenCalledWith();
    expect(spy).not.toHaveBeenCalled();
  });

  it('an error shows the backend message and stays open to retry', async () => {
    const { fixture, button, pickStars, bookingService, alertSpy, ref } = await render();
    vi.spyOn(bookingService, 'review').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500, error: { error: 'Server is down' } })),
    );
    pickStars(2);
    button('Submit').click();
    fixture.detectChanges();
    expect(alertSpy).toHaveBeenCalledWith('Server is down', AlertType.Error);
    expect(ref.close).not.toHaveBeenCalled();
    expect(ref.disableClose).toBe(false);
    expect(button('Submit').disabled).toBe(false);
  });

  it('a 409 (already rated or too late) shows the message and closes with null so the card reloads', async () => {
    const { button, pickStars, bookingService, alertSpy, ref } = await render();
    vi.spyOn(bookingService, 'review').mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({ status: 409, error: { error: 'This rental was already rated' } }),
      ),
    );
    pickStars(4);
    button('Submit').click();
    expect(alertSpy).toHaveBeenCalledWith('This rental was already rated', AlertType.Error);
    expect(ref.close).toHaveBeenCalledWith(null);
  });
});
