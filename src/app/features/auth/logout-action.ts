import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { LucideLogOut } from '@lucide/angular';
import { LOGIN_PATH } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { SidebarAction } from '../../shared/components';

/** Cerrar sesión, al pie del menú lateral: `<app-logout-action footer />`. */
@Component({
  selector: 'app-logout-action',
  imports: [SidebarAction],
  host: { class: 'contents' },
  template: `
    <button app-sidebar-action [icon]="icon" aria-label="Cerrar sesión" (click)="logout()"></button>
  `,
})
export class LogoutAction {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly icon = LucideLogOut;

  protected async logout() {
    // Aunque el backend falle, la sesión local ya se borró: igual va al login.
    await this.session.logout().catch(() => undefined);
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
