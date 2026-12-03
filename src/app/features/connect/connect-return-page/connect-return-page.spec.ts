import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ConnectReturnPage } from './connect-return-page';
import { Connect } from '../../../core/services/connect';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AppRoutes } from '../../../core/enums/routes.enum';
import { ConnectReturnState } from '../../../core/enums/connect-return-state.enum';
import type { ConnectStatus } from '../../../core/interfaces/connect.interface';

describe('ConnectReturnPage', () => {
  async function setup(status: ConnectStatus | 'error') {
    await TestBed.configureTestingModule({
      imports: [ConnectReturnPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const connect = TestBed.inject(Connect);
    if (status === 'error') {
      vi.spyOn(connect, 'getStatus').mockReturnValue(throwError(() => new Error('network error')));
    } else {
      vi.spyOn(connect, 'getStatus').mockReturnValue(of(status));
    }
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');

    const fixture = TestBed.createComponent(ConnectReturnPage);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();

    return { fixture, component, connect, navigateSpy, alertSpy };
  }

  it('calls getStatus() on init', async () => {
    const { connect } = await setup({ hasAccount: true, payoutsEnabled: false });
    expect(connect.getStatus).toHaveBeenCalled();
  });

  it('shows a success alert and goes to the new-listing form when payoutsEnabled is true', async () => {
    const { navigateSpy, alertSpy } = await setup({ hasAccount: true, payoutsEnabled: true });

    expect(alertSpy).toHaveBeenCalledWith(
      'Payouts are set up. You can now list tools.',
      AlertType.Success,
    );
    expect(navigateSpy).toHaveBeenCalledWith(['/', AppRoutes.Items, 'new']);
  });

  it('shows the incomplete state with a "Continue setup" button when payoutsEnabled is false', async () => {
    const { component } = await setup({ hasAccount: true, payoutsEnabled: false });

    expect(component.state()).toBe(ConnectReturnState.Incomplete);
  });

  it('"Continue setup" goes straight back to Stripe', async () => {
    const { component, connect } = await setup({ hasAccount: true, payoutsEnabled: false });
    vi.spyOn(connect, 'startOnboarding').mockReturnValue(of(undefined));

    component.continueSetup();

    expect(connect.startOnboarding).toHaveBeenCalled();
    expect(component.submitting()).toBe(true);
  });

  it('"Continue setup" re-enables the button when the API fails', async () => {
    const { component, connect } = await setup({ hasAccount: true, payoutsEnabled: false });
    vi.spyOn(connect, 'startOnboarding').mockReturnValue(throwError(() => new Error('down')));

    component.continueSetup();

    expect(component.submitting()).toBe(false);
  });

  it('shows the failed state when getStatus() errors', async () => {
    const { component } = await setup('error');

    expect(component.state()).toBe(ConnectReturnState.Failed);
  });
});
