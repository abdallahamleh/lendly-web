import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import {
  Observable,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  switchMap,
} from 'rxjs';
import { Admin } from '../../../core/services/admin';
import { Alert } from '../../../core/services/alert';
import { Auth } from '../../../core/services/auth';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { AdminUserAction } from '../../../core/enums/admin-user-action.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { formatDateTime } from '../../../core/utils/date-format';
import { Confirm } from '../../../shared/confirm-dialog/confirm';
import type { AdminUser, AdminUserResponse } from '../../../core/interfaces/admin.interface';

const DONE: Record<AdminUserAction, string> = {
  [AdminUserAction.Block]: 'User blocked',
  [AdminUserAction.Unblock]: 'User unblocked',
  [AdminUserAction.Promote]: 'User is now an admin',
  [AdminUserAction.Demote]: 'Admin rights removed',
};
const LOAD_ERROR = 'Could not load users. Please try again.';
const ACTION_ERROR = 'Could not update this user. Please try again.';

@Component({
  selector: 'app-admin-users',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.scss',
})
export class AdminUsers implements OnInit {
  protected readonly AdminUserAction = AdminUserAction;
  protected readonly formatDateTime = formatDateTime;

  private adminService = inject(Admin);
  private alert = inject(Alert);
  private auth = inject(Auth);
  private confirmDialog = inject(Confirm);
  private destroyRef = inject(DestroyRef);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);

  query = new FormControl('', { nonNullable: true });

  users = signal<AdminUser[]>([]);
  hasMore = signal(false);
  loading = signal(false);
  loadErrorMessage = signal<string | null>(null);
  busyId = signal<string | null>(null);

  // Every fetch goes through here so switchMap drops a stale page.
  private readonly search$ = new Subject<{ q: string; offset: number }>();
  private lastQuery = '';
  private lastOffset = 0;

  ngOnInit(): void {
    this.search$
      .pipe(
        switchMap(({ q, offset }) =>
          this.adminService.listUsers(q, offset).pipe(
            map((res) => ({ ok: true as const, res, offset })),
            catchError(() => of({ ok: false as const })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.loading.set(false);
        if (!result.ok) {
          this.loadErrorMessage.set(LOAD_ERROR);
          return;
        }
        this.users.set(
          result.offset === 0 ? result.res.users : [...this.users(), ...result.res.users],
        );
        this.hasMore.set(this.users().length < result.res.total);
      });

    this.query.valueChanges
      .pipe(
        debounceTime(300),
        map((q) => q.trim()),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((q) => {
        this.lastQuery = q;
        this.fetch(0);
      });

    this.fetch(0);
  }

  loadMore(): void {
    if (this.loading()) return;
    this.fetch(this.users().length);
  }

  // Repeats the fetch that failed: a new search or a "Load more".
  retry(): void {
    this.fetch(this.lastOffset);
  }

  protected isSelf(user: AdminUser): boolean {
    return this.auth.currentUser()?.id === user.id;
  }

  act(user: AdminUser, action: AdminUserAction): void {
    const ask =
      action === AdminUserAction.Block
        ? this.confirmDialog.ask({
            title: 'Block user?',
            message: `Block ${user.email}? They are logged out, can't log in, and their listings are hidden. Their bookings stay as they are.`,
            confirmLabel: 'Block',
            destructive: true,
          })
        : action === AdminUserAction.Demote
          ? this.confirmDialog.ask({
              title: 'Remove admin rights?',
              message: `${user.email} will no longer have access to the admin page.`,
              confirmLabel: 'Demote',
            })
          : of(true);
    ask.subscribe((confirmed) => {
      if (confirmed) this.submit(user, action);
    });
  }

  private submit(user: AdminUser, action: AdminUserAction): void {
    this.busyId.set(user.id);
    this.request(user.id, action).subscribe({
      next: ({ user: updated }) => {
        this.busyId.set(null);
        this.users.update((list) => list.map((u) => (u.id === updated.id ? updated : u)));
        this.alert.show(DONE[action], AlertType.Success);
        this.refocus(user.id, action);
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.alert.show(apiErrorMessage(err, ACTION_ERROR), AlertType.Error);
        this.refocus(user.id, action);
      },
    });
  }

  // The pressed button was disabled or swapped (Block ↔ Unblock, Promote ↔ Demote): focus its
  // replacement in the same slot.
  private refocus(userId: string, action: AdminUserAction): void {
    const slot =
      action === AdminUserAction.Block || action === AdminUserAction.Unblock ? 'block' : 'admin';
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>(`[data-${slot}-for="${userId}"]`)
          ?.focus(),
      { injector: this.injector },
    );
  }

  private request(id: string, action: AdminUserAction): Observable<AdminUserResponse> {
    switch (action) {
      case AdminUserAction.Block:
        return this.adminService.blockUser(id);
      case AdminUserAction.Unblock:
        return this.adminService.unblockUser(id);
      case AdminUserAction.Promote:
        return this.adminService.promoteUser(id);
      case AdminUserAction.Demote:
        return this.adminService.demoteUser(id);
    }
  }

  private fetch(offset: number): void {
    this.lastOffset = offset;
    this.loading.set(true);
    this.loadErrorMessage.set(null);
    this.search$.next({ q: this.lastQuery, offset });
  }
}
