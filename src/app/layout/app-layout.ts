import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { Session } from '../core/auth/session';
import { Breadcrumbs } from './breadcrumbs';
import type { AreaNav } from './nav';
import { AppSidebar } from './sidebar/app-sidebar';
import { TopBar } from './top-bar';

/**
 * Menú lateral + contenido. Lo usan las dos áreas; cada una pasa su menú por
 * la ruta: `{ path: '', loadComponent: AppLayout, data: { nav: LIBRARY_NAV } }`.
 * El contenido tiene su propio scroll y padding: las páginas no los ponen.
 * Cada página abre con `<app-page-header>`, que en móvil trae el botón del menú.
 * El padding de arriba (pt-5) deja el título centrado con la marca del menú,
 * esté expandido o contraído. Si la página tiene padre en sus migas
 * (`setBreadcrumbs`), arriba va la barra con ellas y el botón del menú pasa ahí.
 */
@Component({
  selector: 'app-layout',
  imports: [AppSidebar, HlmSidebarImports, RouterOutlet, TopBar],
  template: `
    <div hlmSidebarWrapper sidebarWidth="14rem" sidebarWidthIcon="3.5rem" class="h-svh">
      <app-sidebar [nav]="nav" />

      <main hlmSidebarInset class="min-h-0 min-w-0">
        @if (demo()) {
          <p
            role="note"
            class="shrink-0 border-b bg-muted px-6 py-1.5 text-center text-xs text-muted-foreground md:px-10"
          >
            Demo: los cambios los ven todos los visitantes y los datos se restablecen cada noche.
          </p>
        }
        @if (hasParent()) {
          <app-top-bar />
        }
        <div
          class="@container/main flex min-h-0 flex-1 flex-col overflow-y-auto p-6 pt-2 md:p-10 md:pt-3"
        >
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class AppLayout {
  protected readonly nav = inject(ActivatedRoute).snapshot.data['nav'] as AreaNav;
  protected readonly hasParent = inject(Breadcrumbs).hasParent;
  private readonly account = inject(Session).account;
  protected readonly demo = computed(() => this.account()?.demo ?? false);
}
