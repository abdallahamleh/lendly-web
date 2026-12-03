import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ForgotPasswordPage } from './forgot-password-page';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';

describe('ForgotPasswordPage', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [ForgotPasswordPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(ForgotPasswordPage);
    const component = fixture.componentInstance;
    const auth = TestBed.inject(Auth);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    await fixture.whenStable();
    return { fixture, component, auth, alertSpy };
  }

  it('calls Auth.forgotPassword() and shows a generic confirmation on submit', async () => {
    const { component, auth } = await setup();
    vi.spyOn(auth, 'forgotPassword').mockReturnValue(of({ message: 'ok' }));

    component.form.setValue({ email: 'a@b.com' });
    component.submit();

    expect(auth.forgotPassword).toHaveBeenCalledWith('a@b.com');
    expect(component.submitted()).toBe(true);
  });

  it('moves focus to the confirmation heading after a successful submit', async () => {
    const { fixture, component, auth } = await setup();
    vi.spyOn(auth, 'forgotPassword').mockReturnValue(of({ message: 'ok' }));

    component.form.setValue({ email: 'a@b.com' });
    component.submit();
    fixture.detectChanges();
    await fixture.whenStable();

    const h1 = (fixture.nativeElement as HTMLElement).querySelector('h1');
    expect(h1?.textContent).toBe('Check your email');
    expect(document.activeElement).toBe(h1);
  });

  it('focuses the email field on an empty submit', async () => {
    const { fixture, component, auth } = await setup();
    const spy = vi.spyOn(auth, 'forgotPassword');
    fixture.detectChanges();

    component.submit();

    expect(spy).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      (fixture.nativeElement as HTMLElement).querySelector('[formControlName="email"]'),
    );
  });

  it('shows an error alert (not the success confirmation) when the request fails', async () => {
    const { component, auth, alertSpy } = await setup();
    vi.spyOn(auth, 'forgotPassword').mockReturnValue(throwError(() => ({ status: 500 })));

    component.form.setValue({ email: 'a@b.com' });
    component.submit();

    expect(component.submitted()).toBe(false);
    expect(alertSpy).toHaveBeenCalledWith(
      'Could not send the reset link. Please try again.',
      AlertType.Error,
    );
  });
});
