import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Admin } from './admin';
import { AdminAction } from '../enums/admin-action.enum';
import { environment } from '../../../environments/environment';

describe('Admin', () => {
  let service: Admin;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Admin);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('flagged() GETs /admin/bookings', () => {
    service.flagged().subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/admin/bookings`);
    expect(req.request.method).toBe('GET');
    req.flush({ bookings: [] });
  });

  it('resolve() POSTs the action', () => {
    service.resolve('b1', AdminAction.Cancel).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/admin/bookings/b1/resolve`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ action: 'cancel' });
    req.flush({ booking: {} });
  });

  it('listUsers() GETs /admin/users with the query and offset', () => {
    service.listUsers('ann', 20).subscribe();
    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/admin/users`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('q')).toBe('ann');
    expect(req.request.params.get('offset')).toBe('20');
    req.flush({ users: [], total: 0 });
  });

  it('listUsers() leaves out an empty query', () => {
    service.listUsers('', 0).subscribe();
    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/admin/users`);
    expect(req.request.params.has('q')).toBe(false);
    req.flush({ users: [], total: 0 });
  });

  it.each([
    ['blockUser', 'block'],
    ['unblockUser', 'unblock'],
    ['promoteUser', 'promote'],
    ['demoteUser', 'demote'],
  ] as const)('%s() POSTs /admin/users/:id/%s', (method, path) => {
    service[method]('u1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/admin/users/u1/${path}`);
    expect(req.request.method).toBe('POST');
    req.flush({ user: {} });
  });
});
