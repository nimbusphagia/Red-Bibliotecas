import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ContentArea, Sidebar } from '../../shared/components';
import { LogoutAction } from '../auth/logout-action';
import { LIBRARY_NAV } from './navigation';

/**
 * Menú lateral + contenido del área de biblioteca. `appContentArea` va en
 * este template (no en un componente que proyecte el outlet) para que las
 * páginas lo encuentren al inyectar: la inyección sigue a quien declara, no
 * a donde se proyecta.
 */
@Component({
  selector: 'app-library-shell',
  imports: [ContentArea, LogoutAction, RouterOutlet, Sidebar],
  host: { class: 'flex h-dvh' },
  template: `
    <app-sidebar [nav]="nav">
      <app-logout-action footer />
    </app-sidebar>
    <main
      appContentArea
      class="m-4 flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl bg-light-1 shadow-sm"
    >
      <router-outlet />
    </main>
  `,
})
export class LibraryShell {
  protected readonly nav = LIBRARY_NAV;
}
