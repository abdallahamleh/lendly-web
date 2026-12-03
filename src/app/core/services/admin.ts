import { Service, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { AdminAction } from '../enums/admin-action.enum';
import { AdminUserAction } from '../enums/admin-user-action.enum';
import type {
  AdminBookingListResponse,
  AdminResolveResponse,
  AdminUserListResponse,
  AdminUserResponse,
} from '../interfaces/admin.interface';

@Service()
export class Admin {
  private http = inject(HttpClient);

  flagged(): Observable<AdminBookingListResponse> {
    return this.http.get<AdminBookingListResponse>(`${environment.apiUrl}/admin/bookings`);
  }

  resolve(id: string, action: AdminAction): Observable<AdminResolveResponse> {
    return this.http.post<AdminResolveResponse>(
      `${environment.apiUrl}/admin/bookings/${id}/resolve`,
      { action },
    );
  }

  // Paged by offset like item search; the API returns 20 per page, newest first.
  listUsers(q: string, offset: number): Observable<AdminUserListResponse> {
    let params = new HttpParams().set('offset', offset);
    if (q) params = params.set('q', q);
    return this.http.get<AdminUserListResponse>(`${environment.apiUrl}/admin/users`, { params });
  }

  blockUser(id: string): Observable<AdminUserResponse> {
    return this.userAction(id, AdminUserAction.Block);
  }

  unblockUser(id: string): Observable<AdminUserResponse> {
    return this.userAction(id, AdminUserAction.Unblock);
  }

  promoteUser(id: string): Observable<AdminUserResponse> {
    return this.userAction(id, AdminUserAction.Promote);
  }

  demoteUser(id: string): Observable<AdminUserResponse> {
    return this.userAction(id, AdminUserAction.Demote);
  }

  private userAction(id: string, action: AdminUserAction): Observable<AdminUserResponse> {
    return this.http.post<AdminUserResponse>(
      `${environment.apiUrl}/admin/users/${id}/${action}`,
      {},
    );
  }
}
