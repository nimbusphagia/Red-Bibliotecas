import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ContentArea, Sidebar } from '../../shared/components';
import { LogoutAction } from '../auth/logout-action';
import { PLATFORM_NAV } from './navigation';

/** Menú lateral + contenido del área de plataforma. Igual que LibraryShell. */
@Component({
  selector: 'app-platform-shell',
  imports: [ContentArea, LogoutAction, RouterOutlet, Sidebar],
  host: { class: 'flex h-dvh' },
  template: `
    <app-sidebar [nav]="nav">
      <app-logout-action footer />
    </app-sidebar>
    <main appContentArea class="flex min-h-0 min-w-0 flex-1 flex-col">
      <router-outlet />
    </main>
  `,
})
export class PlatformShell {
  protected readonly nav = PLATFORM_NAV;
}
