import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideLogOut,
  lucideMoon,
  lucideSun,
  lucideUserRound,
} from '@ng-icons/lucide';
import { HlmSidebarFooter, HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { LOGIN_PATH } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { Theme } from '../../core/theme';

/**
 * Pie del menú: cambio de tema, enlace a la cuenta (con el nombre del usuario)
 * y cerrar sesión.
 */
@Component({
  selector: 'app-sidebar-account',
  imports: [HlmSidebarImports, NgIcon, RouterLink, RouterLinkActive],
  hostDirectives: [HlmSidebarFooter],
  template: `
    <!-- pb-5 + el p-3 del pie: abajo queda el mismo margen que el contenido (md:pb-8). -->
    <ul hlmSidebarMenu class="pb-5">
      <li hlmSidebarMenuItem>
        <button hlmSidebarMenuButton [tooltip]="themeLabel()" (click)="theme.toggle()">
          <ng-icon [svg]="theme.dark() ? icons.light : icons.dark" />
          <span>{{ themeLabel() }}</span>
        </button>
      </li>
      <li hlmSidebarMenuItem>
        <a
          hlmSidebarMenuButton
          [routerLink]="href()"
          routerLinkActive
          #rla="routerLinkActive"
          ariaCurrentWhenActive="page"
          [isActive]="rla.isActive"
          [variant]="rla.isActive ? 'outline' : 'default'"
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
  protected readonly theme = inject(Theme);

  protected readonly name = computed(() => this.session.account()?.fullName ?? 'Cuenta');
  protected readonly themeLabel = computed(() =>
    this.theme.dark() ? 'Tema claro' : 'Tema oscuro',
  );
  protected readonly icons = {
    account: lucideUserRound,
    logout: lucideLogOut,
    light: lucideSun,
    dark: lucideMoon,
  };

  protected async logout() {
    await this.session.logout();
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
