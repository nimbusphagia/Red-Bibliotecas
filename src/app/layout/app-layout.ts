import { Component, inject } from '@angular/core';
import {
  ActivatedRoute,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideLibrary, lucideLogOut, lucideUserRound } from '@ng-icons/lucide';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { LOGIN_PATH } from '../core/auth/account';
import { Session } from '../core/auth/session';
import type { AreaNav } from './nav';

/**
 * Menú lateral + contenido. Lo usan las dos áreas; cada una pasa su menú por
 * la ruta: `{ path: '', loadComponent: AppLayout, data: { nav: LIBRARY_NAV } }`.
 * El contenido tiene su propio scroll y padding: las páginas no los ponen.
 */
@Component({
  selector: 'app-layout',
  imports: [HlmSidebarImports, NgIcon, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div hlmSidebarWrapper class="h-svh">
      <hlm-sidebar collapsible="icon">
        <div hlmSidebarHeader>
          <ul hlmSidebarMenu>
            <li hlmSidebarMenuItem>
              <a hlmSidebarMenuButton size="lg" [routerLink]="nav.home">
                <div
                  class="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
                >
                  <ng-icon [svg]="icons.logo" />
                </div>
                <div class="grid flex-1 text-start text-sm leading-tight">
                  <span class="truncate font-medium">Red de Bibliotecas</span>
                  <span class="truncate text-xs">{{ nav.name }}</span>
                </div>
              </a>
            </li>
          </ul>
        </div>

        <div hlmSidebarContent>
          <div hlmSidebarGroup>
            <ul hlmSidebarMenu>
              @for (item of nav.items; track item.href) {
                <li hlmSidebarMenuItem>
                  <a
                    hlmSidebarMenuButton
                    [routerLink]="item.href"
                    routerLinkActive
                    #rla="routerLinkActive"
                    ariaCurrentWhenActive="page"
                    [isActive]="rla.isActive"
                    [tooltip]="item.label"
                  >
                    <ng-icon [svg]="item.icon" />
                    <span>{{ item.label }}</span>
                  </a>
                </li>
              }
            </ul>
          </div>
        </div>

        <div hlmSidebarFooter>
          <ul hlmSidebarMenu>
            <li hlmSidebarMenuItem>
              <a
                hlmSidebarMenuButton
                [routerLink]="nav.account"
                routerLinkActive
                #account="routerLinkActive"
                ariaCurrentWhenActive="page"
                [isActive]="account.isActive"
                [tooltip]="session.account()?.fullName ?? 'Cuenta'"
              >
                <ng-icon [svg]="icons.account" />
                <span>{{ session.account()?.fullName ?? 'Cuenta' }}</span>
              </a>
            </li>
            <li hlmSidebarMenuItem>
              <button hlmSidebarMenuButton tooltip="Cerrar sesión" (click)="logout()">
                <ng-icon [svg]="icons.logout" />
                <span>Cerrar sesión</span>
              </button>
            </li>
          </ul>
        </div>
      </hlm-sidebar>

      <main hlmSidebarInset class="min-h-0 min-w-0">
        <header class="flex h-12 shrink-0 items-center border-b px-4">
          <button hlmSidebarTrigger aria-label="Mostrar u ocultar el menú"></button>
        </header>
        <div class="@container/main flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 md:p-6">
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class AppLayout {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly nav = inject(ActivatedRoute).snapshot.data['nav'] as AreaNav;
  protected readonly icons = {
    logo: lucideLibrary,
    account: lucideUserRound,
    logout: lucideLogOut,
  };

  protected async logout() {
    // Aunque el backend falle, la sesión local ya se borró: igual va al login.
    await this.session.logout().catch(() => undefined);
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
