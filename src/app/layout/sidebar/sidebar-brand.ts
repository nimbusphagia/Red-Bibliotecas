import { Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideLibrary } from '@ng-icons/lucide';
import { HlmSidebarHeader } from '@spartan-ng/helm/sidebar';
import type { AreaNav } from '../nav';

/** Cabecera del menú: logo, nombre de la app y del área. */
@Component({
  selector: 'app-sidebar-brand',
  imports: [NgIcon],
  hostDirectives: [HlmSidebarHeader],
  template: `
    <div
      class="flex h-12 w-full items-center gap-2 overflow-hidden p-2 text-sm transition-[width,height,padding] group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0!"
    >
      <div
        class="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
      >
        <ng-icon [svg]="logo" />
      </div>
      <div class="grid flex-1 text-start leading-tight">
        <span class="truncate font-medium">Red de Bibliotecas</span>
        <span class="truncate text-xs">{{ nav().name }}</span>
      </div>
    </div>
  `,
})
export class SidebarBrand {
  readonly nav = input.required<AreaNav>();

  protected readonly logo = lucideLibrary;
}
