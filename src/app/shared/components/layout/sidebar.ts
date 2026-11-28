import { Component, HostAttributeToken, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { LucideIconInput } from '@lucide/angular';
import { cn, navActive } from '../../theme';
import { Icon } from '../base/icon';
import { Surface } from '../base/surface';

export interface NavItem {
  key: string;
  label: string;
  /** Ruta absoluta. El ítem queda activo en ella y en sus subrutas. */
  href: string;
  icon: LucideIconInput;
}

/** Ítems de arriba (`main`) y de abajo (`footer`) del menú lateral. */
export interface Navbar {
  main: readonly NavItem[];
  footer: readonly NavItem[];
}

const itemClasses = (active: boolean) =>
  cn(
    'flex cursor-pointer items-center justify-center rounded-xl p-2.5 transition hover:brightness-95',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lg',
    active ? cn(navActive.box, navActive.label) : 'bg-inset',
  );

/** Se dibuja sobre una Surface dark: inactivo = su inset. El activo va en claro. */
@Component({
  selector: 'app-sidebar-item',
  imports: [Icon, RouterLink, RouterLinkActive],
  template: `
    <a
      [routerLink]="item().href"
      routerLinkActive
      #rla="routerLinkActive"
      ariaCurrentWhenActive="page"
      [attr.aria-label]="item().label"
      [attr.title]="item().label"
      [class]="classes(rla.isActive)"
    >
      <app-icon [icon]="item().icon" size="xl" stroke="sm" />
    </a>
  `,
})
export class SidebarItem {
  readonly item = input.required<NavItem>();

  protected readonly classes = itemClasses;
}

/**
 * Acción (no ruta) con el aspecto de un ítem, p. ej. cerrar sesión:
 * `<button app-sidebar-action footer [icon]="LucideLogOut" aria-label="Salir">`.
 */
@Component({
  selector: 'button[app-sidebar-action]',
  imports: [Icon],
  host: {
    type: 'button',
    '[class]': 'classes',
    '[attr.title]': 'label',
  },
  template: `<app-icon [icon]="icon()" size="xl" stroke="sm" />`,
})
export class SidebarAction {
  readonly icon = input.required<LucideIconInput>();
  // El aria-label (fijo, en el template de quien lo usa) también es el tooltip.
  protected readonly label = inject(new HostAttributeToken('aria-label'));

  protected readonly classes = itemClasses(false);
}

/**
 * Menú lateral de un área. Su ancho es fijo: 96px (`w-24`). Las acciones con
 * el atributo `footer` van al final del grupo de abajo.
 */
@Component({
  selector: 'app-sidebar',
  imports: [SidebarItem, Surface],
  host: {
    role: 'navigation',
    class: 'flex w-24 shrink-0 flex-col items-center justify-between pt-4 pr-2 pb-10 pl-4',
  },
  template: `
    <div appSurface tone="dark" class="flex flex-col gap-6 px-4 py-5">
      @for (item of nav().main; track item.key) {
        <app-sidebar-item [item]="item" />
      }
    </div>
    <div appSurface tone="dark" class="flex flex-col gap-6 p-4">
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
