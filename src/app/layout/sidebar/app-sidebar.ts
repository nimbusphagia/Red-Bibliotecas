import { Component, input } from '@angular/core';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import type { AreaNav } from '../nav';
import { SidebarAccount } from './sidebar-account';
import { SidebarBrand } from './sidebar-brand';
import { SidebarNav } from './sidebar-nav';

/** Menú lateral de un área; colapsa a solo iconos. */
@Component({
  selector: 'app-sidebar',
  imports: [HlmSidebarImports, SidebarAccount, SidebarBrand, SidebarNav],
  template: `
    <hlm-sidebar collapsible="icon">
      <app-sidebar-brand [nav]="nav()" />
      <app-sidebar-nav [items]="nav().items" />
      <app-sidebar-account [href]="nav().account" />
    </hlm-sidebar>
  `,
})
export class AppSidebar {
  readonly nav = input.required<AreaNav>();
}
