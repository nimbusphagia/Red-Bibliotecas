import { Component, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { HlmSidebarContent, HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { filter, map } from 'rxjs';
import type { NavItem } from '../nav';

/**
 * Enlaces del área; el de la ruta actual (o una subruta) queda activo. Si el
 * enlace tiene subpáginas, van debajo en una lista que se abre sola dentro de
 * la sección y se puede abrir o cerrar con la flecha. Estando en una
 * subpágina, se marca ella y no el enlace de arriba.
 */
@Component({
  selector: 'app-sidebar-nav',
  imports: [HlmSidebarImports, NgIcon, RouterLink],
  hostDirectives: [HlmSidebarContent],
  template: `
    <div hlmSidebarGroup class="p-3">
      <ul hlmSidebarMenu>
        @for (item of items(); track item.href) {
          @let active = isActive(item.href) && !activeChild(item);
          <li hlmSidebarMenuItem>
            <a
              hlmSidebarMenuButton
              class="text-sidebar-muted-foreground hover:text-sidebar-accent-foreground aria-[current=page]:text-sidebar-accent-foreground"
              [routerLink]="item.href"
              [attr.aria-current]="active ? 'page' : null"
              [isActive]="active"
              [variant]="active ? 'outline' : 'default'"
              [tooltip]="item.label"
            >
              <ng-icon [svg]="item.icon" />
              <span>{{ item.label }}</span>
            </a>

            @if (item.children?.length) {
              @let open = isOpen(item);
              <button
                hlmSidebarMenuAction
                type="button"
                [attr.aria-label]="(open ? 'Cerrar ' : 'Abrir ') + item.label"
                [attr.aria-expanded]="open"
                (click)="toggle(item)"
              >
                <ng-icon
                  [svg]="icons.chevron"
                  class="transition-transform"
                  [class.rotate-90]="open"
                />
              </button>

              @if (open) {
                <ul hlmSidebarMenuSub>
                  @for (child of item.children; track child.href) {
                    <li hlmSidebarMenuSubItem>
                      <a
                        hlmSidebarMenuSubButton
                        class="text-sidebar-muted-foreground hover:text-sidebar-accent-foreground aria-[current=page]:text-sidebar-accent-foreground"
                        [routerLink]="child.href"
                        [attr.aria-current]="isActive(child.href) ? 'page' : null"
                        [isActive]="isActive(child.href)"
                      >
                        <ng-icon [svg]="child.icon" />
                        <span>{{ child.label }}</span>
                      </a>
                    </li>
                  }
                </ul>
              }
            }
          </li>
        }
      </ul>
    </div>
  `,
})
export class SidebarNav {
  readonly items = input.required<readonly NavItem[]>();

  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  /** Listas abiertas o cerradas a mano; las demás siguen a la ruta. */
  private readonly toggled = signal<Record<string, boolean>>({});

  /** La ruta actual es `href` o una subruta suya. */
  protected isActive(href: string): boolean {
    const path = this.url().split(/[?#]/)[0];
    return path === href || path.startsWith(href + '/');
  }

  protected activeChild(item: NavItem): boolean {
    return item.children?.some((c) => this.isActive(c.href)) ?? false;
  }

  protected isOpen(item: NavItem): boolean {
    return this.toggled()[item.href] ?? this.isActive(item.href);
  }

  protected toggle(item: NavItem): void {
    const open = !this.isOpen(item);
    this.toggled.update((t) => ({ ...t, [item.href]: open }));
  }

  protected readonly icons = { chevron: lucideChevronRight };
}
