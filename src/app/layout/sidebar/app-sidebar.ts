import { Component, input } from '@angular/core';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import type { AreaNav } from '../nav';
import { SidebarAccount } from './sidebar-account';
import { SidebarBrand } from './sidebar-brand';
import { SidebarNav } from './sidebar-nav';

@Component({
  selector: 'app-sidebar',
  imports: [HlmSidebarImports, SidebarAccount, SidebarBrand, SidebarNav],
  template: `
    <hlm-sidebar collapsible="icon">
      <app-sidebar-brand class="p-3" [nav]="nav()" />
      <!-- Contraído, sin separador: el logo queda junto a los iconos del menú. -->
      <hlm-sidebar-separator class="group-data-[collapsible=icon]:hidden" />
      <app-sidebar-nav [items]="nav().items" />
      <app-sidebar-account
        class="p-3"
        [href]="nav().account"
        [settings]="nav().settings"
        [help]="nav().help"
      />
      <!-- Clic en el borde del menú para contraerlo/expandirlo. -->
      <button hlmSidebarRail aria-label="Contraer o expandir el menú"></button>
    </hlm-sidebar>
  `,
})
export class AppSidebar {
  readonly nav = input.required<AreaNav>();
}
