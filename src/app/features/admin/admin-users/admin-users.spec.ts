import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { AdminUsers } from './admin-users';
import { Admin } from '../../../core/services/admin';
import { Alert } from '../../../core/services/alert';
import { Auth } from '../../../core/services/auth';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AdminUserAction } from '../../../core/enums/admin-user-action.enum';
import { AuthProvider } from '../../../core/enums/auth-provider.enum';
import type { AdminUser } from '../../../core/interfaces/admin.interface';

const ann: AdminUser = {
  id: 'u1',
  email: 'ann@example.com',
  name: 'Ann',
  emailVerified: true,
  isLender: true,
  isAdmin: false,
  blockedAt: null,
  createdAt: '2026-10-01T10:00:00Z',
};
const me: AdminUser = {
  ...ann,
  id: 'me',
  email: 'me@example.com',
  name: null,
  isLender: false,
  isAdmin: true,
};

async function setup(users: AdminUser[] = [ann, me], hasMore = false) {
  await TestBed.configureTestingModule({
    imports: [AdminUsers],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  }).compileComponents();
  TestBed.inject(Auth).refreshCurrentUser().subscribe();
  TestBed.inject(HttpTestingController)
    .expectOne((r) => r.url.endsWith('/auth/me'))
    .flush({
      id: 'me',
      email: 'me@example.com',
      name: null,
      emailVerified: true,
      isLender: false,
      phoneNumber: null,
      isOnboarded: true,
      authProvider: AuthProvider.Local,
      packetaDefaultPickupPointId: null,
      packetaDefaultPickupPointName: null,
      isAdmin: true,
    });
  const service = TestBed.inject(Admin);
  const listSpy = vi
    .spyOn(service, 'listUsers')
    .mockReturnValue(of({ users, total: hasMore ? users.length + 1 : users.length }));
  const alertSpy = vi.spyOn(TestBed.inject(Alert), 'show');
  const askSpy = vi.spyOn(TestBed.inject(Confirm), 'ask').mockReturnValue(of(true));
  const fixture = TestBed.createComponent(AdminUsers);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, component: fixture.componentInstance, service, listSpy, alertSpy, askSpy, el };
}

function cards(el: HTMLElement): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>('.admin-user'));
}

function button(card: HTMLElement, label: string): HTMLButtonElement | undefined {
  return Array.from(card.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === label,
  );
}

describe('AdminUsers', () => {
  afterEach(() => vi.useRealTimers());

  it('loads everyone on start', async () => {
    const { listSpy } = await setup();
    expect(listSpy).toHaveBeenCalledWith('', 0);
  });

  it('shows the email, name and badges of each user', async () => {
    const { el } = await setup([{ ...ann, isAdmin: true, blockedAt: '2026-10-05T10:00:00Z' }]);
    const text = cards(el)[0].textContent ?? '';
    expect(text).toContain('ann@example.com');
    expect(text).toContain('Ann');
    const badges = Array.from(cards(el)[0].querySelectorAll('.badge')).map((b) =>
      b.textContent?.trim(),
    );
    expect(badges).toEqual(['Lender', 'Admin', 'Blocked']);
  });

  it('searches 300 ms after typing stops', async () => {
    const { component, listSpy } = await setup();
    listSpy.mockClear();
    vi.useFakeTimers();
    component.query.setValue('an');
    component.query.setValue(' ann ');
    await vi.advanceTimersByTimeAsync(299);
    expect(listSpy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(listSpy).toHaveBeenCalledWith('ann', 0);
  });

  it('appends the next page on Load more', async () => {
    const { fixture, component, listSpy, el } = await setup([ann], true);
    expect(el.textContent).toContain('Load more');
    listSpy.mockReturnValue(of({ users: [me], total: 1 }));
    component.loadMore();
    fixture.detectChanges();
    expect(listSpy).toHaveBeenLastCalledWith('', 1);
    expect(cards(el).length).toBe(2);
    expect(el.textContent).not.toContain('Load more');
  });

  it('asks before blocking, then updates the row and shows a toast', async () => {
    const { fixture, component, service, alertSpy, askSpy, el } = await setup();
    vi.spyOn(service, 'blockUser').mockReturnValue(
      of({ user: { ...ann, blockedAt: '2026-11-01T10:00:00Z' } }),
    );

    component.act(ann, AdminUserAction.Block);
    fixture.detectChanges();

    expect(askSpy).toHaveBeenCalledTimes(1);
    expect(askSpy.mock.calls[0][0].destructive).toBe(true);
    expect(service.blockUser).toHaveBeenCalledWith('u1');
    expect(alertSpy).toHaveBeenCalledWith('User blocked', AlertType.Success);
    expect(button(cards(el)[0], 'Unblock')).toBeDefined();
  });

  it('asks before demoting', async () => {
    const { component, service, askSpy } = await setup();
    vi.spyOn(service, 'demoteUser').mockReturnValue(of({ user: { ...ann, isAdmin: false } }));
    component.act({ ...ann, isAdmin: true }, AdminUserAction.Demote);
    expect(askSpy).toHaveBeenCalledTimes(1);
    expect(service.demoteUser).toHaveBeenCalledWith('u1');
  });

  it('does nothing when the confirmation is declined', async () => {
    const { component, service, askSpy } = await setup();
    askSpy.mockReturnValue(of(false));
    const spy = vi.spyOn(service, 'blockUser');
    component.act(ann, AdminUserAction.Block);
    expect(spy).not.toHaveBeenCalled();
  });

  it('promotes without asking', async () => {
    const { fixture, component, service, alertSpy, askSpy, el } = await setup();
    vi.spyOn(service, 'promoteUser').mockReturnValue(of({ user: { ...ann, isAdmin: true } }));
    component.act(ann, AdminUserAction.Promote);
    fixture.detectChanges();
    expect(askSpy).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith('User is now an admin', AlertType.Success);
    expect(button(cards(el)[0], 'Demote')).toBeDefined();
  });

  it('after Block, focus lands on the Unblock button that replaced it', async () => {
    const { fixture, component, service, el } = await setup();
    vi.spyOn(service, 'blockUser').mockReturnValue(
      of({ user: { ...ann, blockedAt: '2026-11-01T10:00:00Z' } }),
    );
    component.act(ann, AdminUserAction.Block);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(button(cards(el)[0], 'Unblock'));
  });

  it('after Promote, focus lands on the Demote button that replaced it', async () => {
    const { fixture, component, service, el } = await setup();
    vi.spyOn(service, 'promoteUser').mockReturnValue(of({ user: { ...ann, isAdmin: true } }));
    component.act(ann, AdminUserAction.Promote);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(button(cards(el)[0], 'Demote'));
  });

  it("shows the server's message when an action fails", async () => {
    const { component, service, alertSpy } = await setup();
    vi.spyOn(service, 'blockUser').mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { code: 'cannot_change_self', error: 'Not on yourself' },
          }),
      ),
    );
    component.act(ann, AdminUserAction.Block);
    expect(alertSpy).toHaveBeenCalledWith('Not on yourself', AlertType.Error);
  });

  it('disables Block and Demote on your own row', async () => {
    const { el } = await setup();
    const own = cards(el)[1];
    expect(button(own, 'Block')?.disabled).toBe(true);
    expect(button(own, 'Demote')?.disabled).toBe(true);
    expect(button(cards(el)[0], 'Block')?.disabled).toBe(false);
  });
});
