import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideLogOut, lucideUserRound } from '@ng-icons/lucide';
import { HlmSidebarFooter, HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { LOGIN_PATH } from '../../core/auth/account';
import { Session } from '../../core/auth/session';

/** Pie del menú: enlace a la cuenta (con el nombre del usuario) y cerrar sesión. */
@Component({
  selector: 'app-sidebar-account',
  imports: [HlmSidebarImports, NgIcon, RouterLink, RouterLinkActive],
  hostDirectives: [HlmSidebarFooter],
  template: `
    <ul hlmSidebarMenu>
      <li hlmSidebarMenuItem>
        <a
          hlmSidebarMenuButton
          [routerLink]="href()"
          routerLinkActive
          #rla="routerLinkActive"
          ariaCurrentWhenActive="page"
          [isActive]="rla.isActive"
          [tooltip]="name()"
        >
          <ng-icon [svg]="icons.account" />
          <span>{{ name() }}</span>
        </a>
      </li>
      <li hlmSidebarMenuItem>
        <button hlmSidebarMenuButton tooltip="Cerrar sesión" (click)="logout()">
          <ng-icon [svg]="icons.logout" />
          <span>Cerrar sesión</span>
        </button>
      </li>
    </ul>
  `,
})
export class SidebarAccount {
  readonly href = input.required<string>();

  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly name = computed(() => this.session.account()?.fullName ?? 'Cuenta');
  protected readonly icons = { account: lucideUserRound, logout: lucideLogOut };

  protected async logout() {
    await this.session.logout();
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
