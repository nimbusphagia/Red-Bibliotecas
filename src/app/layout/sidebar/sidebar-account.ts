import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideLogOut,
  lucideMoon,
  lucidePanelLeftClose,
  lucidePanelLeftOpen,
  lucideSun,
  lucideUserRound,
} from '@ng-icons/lucide';
import { HlmSidebarFooter, HlmSidebarImports, HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { LOGIN_PATH } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { Theme } from '../../core/theme';

/**
 * Pie del menú: contraer/expandir el propio menú, enlace a la cuenta (con el
 * nombre del usuario), cambio de tema y cerrar sesión.
 */
@Component({
  selector: 'app-sidebar-account',
  imports: [HlmSidebarImports, NgIcon, RouterLink, RouterLinkActive],
  hostDirectives: [HlmSidebarFooter],
  template: `
    <!-- pb-4 + el p-2 del pie: abajo queda el mismo margen que el contenido (md:pb-6). -->
    <ul hlmSidebarMenu class="pb-4">
      <li hlmSidebarMenuItem>
        <button hlmSidebarMenuButton [tooltip]="toggleLabel()" (click)="sidebar.toggleSidebar()">
          <ng-icon [svg]="expanded() ? icons.collapse : icons.expand" />
          <span>{{ toggleLabel() }}</span>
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
          [tooltip]="name()"
        >
          <ng-icon [svg]="icons.account" />
          <span>{{ name() }}</span>
        </a>
      </li>
      <li hlmSidebarMenuItem>
        <button hlmSidebarMenuButton [tooltip]="themeLabel()" (click)="theme.toggle()">
          <ng-icon [svg]="theme.dark() ? icons.light : icons.dark" />
          <span>{{ themeLabel() }}</span>
        </button>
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
  protected readonly sidebar = inject(HlmSidebarService);

  protected readonly name = computed(() => this.session.account()?.fullName ?? 'Cuenta');
  protected readonly themeLabel = computed(() =>
    this.theme.dark() ? 'Tema claro' : 'Tema oscuro',
  );
  // En móvil el menú es un panel que solo se ve abierto: el botón siempre lo cierra.
  protected readonly expanded = computed(() => this.sidebar.isMobile() || this.sidebar.open());
  protected readonly toggleLabel = computed(() => {
    if (this.sidebar.isMobile()) return 'Cerrar menú';
    return this.expanded() ? 'Contraer menú' : 'Expandir menú';
  });
  protected readonly icons = {
    account: lucideUserRound,
    logout: lucideLogOut,
    light: lucideSun,
    dark: lucideMoon,
    collapse: lucidePanelLeftClose,
    expand: lucidePanelLeftOpen,
  };

  protected async logout() {
    await this.session.logout();
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
