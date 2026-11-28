import { Component, HostAttributeToken, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { LucideIconInput } from '@lucide/angular';
import { Icon } from '../base/icon';
import { Text } from '../base/text';

export interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: LucideIconInput;
}

export interface Navbar {
  main: readonly NavItem[];
  footer: readonly NavItem[];
}

const itemClass =
  'flex cursor-pointer items-center p-2 pl-4 w-[180px] rounded-lg gap-2 data-active:bg-light-1/50 data-active:shadow-xs data-active:*:text-dark-1!';

@Component({
  selector: 'app-sidebar-item',
  imports: [Text, Icon, RouterLink, RouterLinkActive],
  template: `
    <a
      [routerLink]="item().href"
      routerLinkActive
      #rla="routerLinkActive"
      ariaCurrentWhenActive="page"
      [attr.aria-label]="item().label"
      [attr.title]="item().label"
      [attr.data-active]="rla.isActive || null"
      [class]="itemClass"
    >
      <app-icon [icon]="item().icon" size="xl" stroke="sm" />
      <h4 appText="itemSm">{{ item().label }}</h4>
    </a>
  `,
})
export class SidebarItem {
  readonly item = input.required<NavItem>();

  protected readonly itemClass = itemClass;
}

@Component({
  selector: 'button[app-sidebar-action]',
  imports: [Icon],
  host: {
    type: 'button',
    class: itemClass,
    '[attr.title]': 'label',
  },
  template: `<app-icon [icon]="icon()" size="xl" stroke="sm" />`,
})
export class SidebarAction {
  readonly icon = input.required<LucideIconInput>();
  protected readonly label = inject(new HostAttributeToken('aria-label'));
}

@Component({
  selector: 'app-sidebar',
  imports: [SidebarItem],
  host: {
    role: 'navigation',
    class: 'flex shrink-0 flex-col p-2 ',
  },
  template: `
    <div class="h-[50px]"><h1>Logo</h1></div>
    <div class="flex flex-col gap-2">
      @for (item of nav().main; track item.key) {
        <app-sidebar-item [item]="item" />
      }
    </div>
    <div class="mt-auto flex flex-col gap-2">
      @for (item of nav().footer; track item.key) {
        <app-sidebar-item [item]="item" />
      }
      <ng-content select="[footer]" />
    </div>
  `,
})
export class Sidebar {
  readonly nav = input.required<Navbar>();
}
