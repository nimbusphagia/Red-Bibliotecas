import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideChevronsUpDown,
  lucideCircleHelp,
  lucideLogOut,
  lucidePalette,
  lucideSettings,
  lucideUserRound,
} from '@ng-icons/lucide';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSidebarFooter, HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { LOGIN_PATH, ROLE_LABEL } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { Theme, THEMES } from '../../core/theme';
import type { NavItem } from '../nav';

/**
 * Pie del menú: configuración, selector de tema (si hay varios), ayuda y, tras un
 * separador, la cuenta (rol y usuario), que abre un menú con el enlace a la cuenta
 * y cerrar sesión.
 */
@Component({
  selector: 'app-sidebar-account',
  imports: [
    HlmDropdownMenuImports,
    HlmSidebarImports,
    NgIcon,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
  ],
  hostDirectives: [HlmSidebarFooter],
  template: `
    <ng-template #navLink let-link>
      <li hlmSidebarMenuItem>
        <a
          hlmSidebarMenuButton
          class="text-sidebar-muted-foreground hover:text-sidebar-accent-foreground aria-[current=page]:text-sidebar-accent-foreground"
          [routerLink]="link.href"
          routerLinkActive
          #rla="routerLinkActive"
          ariaCurrentWhenActive="page"
          [isActive]="rla.isActive"
          [variant]="rla.isActive ? 'outline' : 'default'"
          [tooltip]="link.label"
        >
          <ng-icon [svg]="link.icon" />
          <span>{{ link.label }}</span>
        </a>
      </li>
    </ng-template>

    <ul hlmSidebarMenu>
      <ng-container *ngTemplateOutlet="navLink; context: { $implicit: settingsLink() }" />
      @if (themes.length > 1) {
        <li hlmSidebarMenuItem>
          <button
            hlmSidebarMenuButton
            class="text-sidebar-muted-foreground hover:text-sidebar-accent-foreground"
            tooltip="Tema"
            [hlmDropdownMenuTrigger]="themeMenu"
            side="right"
            align="end"
          >
            <ng-icon [svg]="icons.theme" />
            <span>Tema</span>
          </button>
        </li>
      }
      <ng-container *ngTemplateOutlet="navLink; context: { $implicit: helpLink() }" />
      <li hlmSidebarMenuItem>
        <hlm-sidebar-separator class="mx-0 my-2 flex" />
      </li>
      <li hlmSidebarMenuItem>
        <button
          hlmSidebarMenuButton
          size="lg"
          class="h-10 p-1"
          [tooltip]="role()"
          [hlmDropdownMenuTrigger]="menu"
          side="right"
          align="end"
        >
          <span
            class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent"
          >
            <ng-icon [svg]="icons.account" />
          </span>
          <span class="grid flex-1 text-start leading-tight">
            <span class="truncate font-medium">{{ role() }}</span>
            <span class="truncate text-xs text-muted-foreground">{{ username() }}</span>
          </span>
          <ng-icon [svg]="icons.expand" class="ms-auto text-muted-foreground" />
        </button>
      </li>
    </ul>

    <ng-template #themeMenu>
      <div hlmDropdownMenu class="min-w-48">
        <hlm-dropdown-menu-group>
          @for (option of themes; track option.id) {
            <button
              hlmDropdownMenuRadio
              type="button"
              [checked]="theme.current() === option.id"
              (triggered)="theme.select(option.id)"
            >
              {{ option.label }}
              <hlm-dropdown-menu-radio-indicator />
            </button>
          }
        </hlm-dropdown-menu-group>
      </div>
    </ng-template>

    <ng-template #menu>
      <div hlmDropdownMenu class="min-w-48">
        <a hlmDropdownMenuItem [routerLink]="href()">
          <ng-icon [svg]="icons.account" />
          Mi cuenta
        </a>
        <hlm-dropdown-menu-separator />
        <button hlmDropdownMenuItem type="button" (click)="logout()">
          <ng-icon [svg]="icons.logout" />
          Cerrar sesión
        </button>
      </div>
    </ng-template>
  `,
})
export class SidebarAccount {
  readonly href = input.required<string>();
  readonly settings = input.required<string>();
  readonly help = input.required<string>();

  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly theme = inject(Theme);
  protected readonly themes = THEMES;

  protected readonly role = computed(() => {
    const role = this.session.account()?.role;
    return role ? ROLE_LABEL[role] : 'Cuenta';
  });
  protected readonly username = computed(() => this.session.account()?.username ?? '');
  protected readonly helpLink = computed<NavItem>(() => ({
    label: 'Ayuda',
    href: this.help(),
    icon: lucideCircleHelp,
  }));
  protected readonly settingsLink = computed<NavItem>(() => ({
    label: 'Configuración',
    href: this.settings(),
    icon: lucideSettings,
  }));
  protected readonly icons = {
    account: lucideUserRound,
    expand: lucideChevronsUpDown,
    logout: lucideLogOut,
    theme: lucidePalette,
  };

  protected async logout() {
    await this.session.logout();
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
