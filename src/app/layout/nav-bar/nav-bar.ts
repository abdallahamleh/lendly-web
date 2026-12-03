import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { Auth } from '../../core/services/auth';
import { AppRoutes } from '../../core/enums/routes.enum';

@Component({
  selector: 'app-nav-bar',
  imports: [RouterLink, RouterLinkActive, MatButtonModule, MatMenuModule],
  templateUrl: './nav-bar.html',
  styleUrl: './nav-bar.scss',
})
export class NavBar {
  protected readonly AppRoutes = AppRoutes;

  private auth = inject(Auth);
  private router = inject(Router);

  readonly isAuthenticated = this.auth.isAuthenticated;
  readonly isLender = computed(() => this.auth.currentUser()?.isLender ?? false);
  readonly isOnboarded = computed(() => this.auth.currentUser()?.isOnboarded ?? false);
  readonly isAdmin = computed(() => this.auth.currentUser()?.isAdmin ?? false);

  readonly firstName = computed(() => {
    const user = this.auth.currentUser();
    if (!user?.isOnboarded) return '';
    return user.name?.trim().split(/\s+/)[0] ?? '';
  });

  logout(): void {
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/', AppRoutes.Login]),
      error: () => {
        this.auth.clearSession();
        this.router.navigate(['/', AppRoutes.Login]);
      },
    });
  }
}
