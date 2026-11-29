import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmSidebarContent, HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import type { NavItem } from '../nav';

/** Enlaces del área; el de la ruta actual (o una subruta) queda activo. */
@Component({
  selector: 'app-sidebar-nav',
  imports: [HlmSidebarImports, NgIcon, RouterLink, RouterLinkActive],
  hostDirectives: [HlmSidebarContent],
  template: `
    <div hlmSidebarGroup class="p-3">
      <ul hlmSidebarMenu>
        @for (item of items(); track item.href) {
          <li hlmSidebarMenuItem>
            <a
              hlmSidebarMenuButton
              [routerLink]="item.href"
              routerLinkActive
              #rla="routerLinkActive"
              ariaCurrentWhenActive="page"
              [isActive]="rla.isActive"
              [variant]="rla.isActive ? 'outline' : 'default'"
              [tooltip]="item.label"
            >
              <ng-icon [svg]="item.icon" />
              <span>{{ item.label }}</span>
            </a>
          </li>
        }
      </ul>
    </div>
  `,
})
export class SidebarNav {
  readonly items = input.required<readonly NavItem[]>();
}
