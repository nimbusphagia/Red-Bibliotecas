import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideLibrary } from '@ng-icons/lucide';
import { HlmSidebarHeader, HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import type { AreaNav } from '../nav';

/** Cabecera del menú: logo, nombre de la app y del área; lleva al inicio del área. */
@Component({
  selector: 'app-sidebar-brand',
  imports: [HlmSidebarImports, NgIcon, RouterLink],
  hostDirectives: [HlmSidebarHeader],
  template: `
    <ul hlmSidebarMenu>
      <li hlmSidebarMenuItem>
        <a hlmSidebarMenuButton size="lg" [routerLink]="nav().home">
          <div
            class="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
          >
            <ng-icon [svg]="logo" />
          </div>
          <div class="grid flex-1 text-start text-sm leading-tight">
            <span class="truncate font-medium">Red de Bibliotecas</span>
            <span class="truncate text-xs">{{ nav().name }}</span>
          </div>
        </a>
      </li>
    </ul>
  `,
})
export class SidebarBrand {
  readonly nav = input.required<AreaNav>();

  protected readonly logo = lucideLibrary;
}
