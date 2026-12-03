import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { OnboardingPage } from './onboarding-page';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import type { User } from '../../../core/interfaces/user.interface';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';

describe('OnboardingPage', () => {
  const onboardedUser: User = {
    id: '1',
    email: 'a@b.com',
    name: 'Anna',
    emailVerified: true,
    isLender: true,
    phoneNumber: '+420123456789',
    isOnboarded: true,
    authProvider: AuthProvider.Local,
    packetaDefaultPickupPointId: null,
    packetaDefaultPickupPointName: null,
    isAdmin: false,
  };

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [OnboardingPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(OnboardingPage);
    const component = fixture.componentInstance;
    const auth = TestBed.inject(Auth);
    const router = TestBed.inject(Router);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
    await fixture.whenStable();
    return { fixture, component, auth, router, alertSpy };
  }

  it('prefills the name field from the current user, defaults phone to +420', async () => {
    await TestBed.configureTestingModule({
      imports: [OnboardingPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    vi.spyOn(auth, 'currentUser').mockReturnValue({ ...onboardedUser, name: 'Google Name' });

    const fixture = TestBed.createComponent(OnboardingPage);
    const component = fixture.componentInstance;

    expect(component.form.controls.name.value).toBe('Google Name');
    expect(component.form.controls.phoneNumber.value).toBe('+420');
  });

  it('defaults isLender to false', async () => {
    const { component } = await setup();
    expect(component.form.controls.isLender.value).toBe(false);
  });

  it('defaults tosAccepted to false, making the form invalid until checked', async () => {
    const { component } = await setup();
    expect(component.form.controls.tosAccepted.value).toBe(false);
    expect(component.form.controls.tosAccepted.valid).toBe(false);
  });

  it('does not call completeOnboarding() when the form is invalid', async () => {
    const { component, auth } = await setup();
    const spy = vi.spyOn(auth, 'completeOnboarding');
    component.form.controls.name.setValue('');
    component.submit();
    expect(spy).not.toHaveBeenCalled();
  });

  it('treats a whitespace-only or over-100-character name as invalid', async () => {
    const { component, auth } = await setup();
    const spy = vi.spyOn(auth, 'completeOnboarding');
    component.form.setValue({
      name: '   ',
      isLender: false,
      phoneNumber: '+420123456789',
      tosAccepted: true,
    });
    expect(component.form.controls.name.hasError('blank')).toBe(true);
    component.submit();
    component.form.controls.name.setValue('a'.repeat(101));
    expect(component.form.controls.name.hasError('maxlength')).toBe(true);
    component.submit();
    expect(spy).not.toHaveBeenCalled();
  });

  it('shows the length error for an over-100-character name', async () => {
    const { fixture, component } = await setup();
    component.form.controls.name.setValue('a'.repeat(101));
    component.form.controls.name.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Full name must be at most 100 characters.',
    );
  });

  it('describes the terms checkbox with its error once touched', async () => {
    const { fixture, component } = await setup();
    component.form.controls.tosAccepted.markAsTouched();
    fixture.detectChanges();

    const error: HTMLElement = fixture.nativeElement.querySelector('#tos-error');
    const checkbox: HTMLInputElement = fixture.nativeElement.querySelector(
      'mat-checkbox[formcontrolname="tosAccepted"] input',
    );
    expect(error.getAttribute('role')).toBe('alert');
    expect(checkbox.getAttribute('aria-describedby')).toBe('tos-error');
  });

  it('does not call completeOnboarding() when tosAccepted is unchecked', async () => {
    const { component, auth } = await setup();
    const spy = vi.spyOn(auth, 'completeOnboarding');
    component.form.setValue({
      name: 'Anna',
      isLender: true,
      phoneNumber: '+420123456789',
      tosAccepted: false,
    });
    component.submit();
    expect(spy).not.toHaveBeenCalled();
  });

  it('calls Auth.completeOnboarding() and navigates to /home on success', async () => {
    const { component, auth, router } = await setup();
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(auth, 'completeOnboarding').mockReturnValue(of({ user: onboardedUser }));

    component.form.setValue({
      name: 'Anna',
      isLender: true,
      phoneNumber: '+420123456789',
      tosAccepted: true,
    });
    component.submit();

    expect(auth.completeOnboarding).toHaveBeenCalledWith('Anna', true, '+420123456789', true);
    expect(navigateSpy).toHaveBeenCalledWith('/' + AppRoutes.Home);
  });

  async function submitWithReturnUrl(returnUrl: string) {
    await TestBed.configureTestingModule({
      imports: [OnboardingPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ returnUrl }) } },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(OnboardingPage);
    const auth = TestBed.inject(Auth);
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(auth, 'completeOnboarding').mockReturnValue(of({ user: onboardedUser }));
    fixture.componentInstance.form.setValue({
      name: 'Anna',
      isLender: true,
      phoneNumber: '+420123456789',
      tosAccepted: true,
    });
    fixture.componentInstance.submit();
    return navigateSpy;
  }

  it('navigates to returnUrl after onboarding', async () => {
    expect(await submitWithReturnUrl('/items/42')).toHaveBeenCalledWith('/items/42');
  });

  it('ignores an external returnUrl after onboarding', async () => {
    expect(await submitWithReturnUrl('//evil.com')).toHaveBeenCalledWith('/' + AppRoutes.Home);
  });

  it('shows an error alert when completeOnboarding() fails', async () => {
    const { component, auth, alertSpy } = await setup();
    vi.spyOn(auth, 'completeOnboarding').mockReturnValue(
      throwError(() => new Error('bad request')),
    );

    component.form.setValue({
      name: 'Anna',
      isLender: true,
      phoneNumber: '+420123456789',
      tosAccepted: true,
    });
    component.submit();

    expect(alertSpy).toHaveBeenCalledWith(
      'Could not save your details. Please check them and try again.',
      AlertType.Error,
    );
  });

  it('links the consent checkbox to the Terms & Privacy page', async () => {
    const { fixture } = await setup();
    fixture.detectChanges();
    const link: HTMLAnchorElement | null = fixture.nativeElement.querySelector(
      'mat-checkbox a[href="/terms"]',
    );
    expect(link).not.toBeNull();
    expect(link!.getAttribute('target')).toBe('_blank');
  });
});
