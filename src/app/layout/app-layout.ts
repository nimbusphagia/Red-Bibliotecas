import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import type { AreaNav } from './nav';
import { AppSidebar } from './sidebar/app-sidebar';

/**
 * Menú lateral + contenido. Lo usan las dos áreas; cada una pasa su menú por
 * la ruta: `{ path: '', loadComponent: AppLayout, data: { nav: LIBRARY_NAV } }`.
 * El contenido tiene su propio scroll y padding: las páginas no los ponen.
 * Cada página abre con `<app-page-header>`, que en móvil trae el botón del menú.
 * El padding de arriba (pt-4) deja el título centrado con la marca del menú,
 * esté expandido o contraído.
 */
@Component({
  selector: 'app-layout',
  imports: [AppSidebar, HlmSidebarImports, RouterOutlet],
  template: `
    <div hlmSidebarWrapper class="h-svh">
      <app-sidebar [nav]="nav" />

      <main hlmSidebarInset class="min-h-0 min-w-0">
        <div
          class="@container/main flex min-h-0 flex-1 flex-col overflow-y-auto p-4 md:px-6 md:pb-6"
        >
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class AppLayout {
  protected readonly nav = inject(ActivatedRoute).snapshot.data['nav'] as AreaNav;
}
