import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronRight, lucideHouse } from '@ng-icons/lucide';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { Breadcrumbs } from './breadcrumbs';
import { TopBarActionsSlot } from './top-bar-actions';

/**
 * Franja de arriba del contenido: las migas de la página (con el inicio del
 * área delante si no tiene miga padre) y, a la derecha, sus acciones
 * (`appTopBarActions`).
 * En móvil lleva también el botón que abre el menú.
 */
@Component({
  selector: 'app-top-bar',
  imports: [HlmSidebarImports, NgIcon, NgTemplateOutlet, RouterLink],
  host: { class: 'flex h-12 shrink-0 items-center gap-1.5 border-b bg-surface px-6 md:px-10' },
  template: `
    <button hlmSidebarTrigger class="md:hidden" aria-label="Abrir menú"></button>

    <nav aria-label="Migas de pan" class="min-w-0 ps-1">
      <ol class="flex min-w-0 items-center gap-2.5 text-sm text-muted-foreground">
        <!-- Sin miga padre, el inicio del área hace de padre. -->
        @if (!hasParent()) {
          <li class="flex shrink-0">
            <a
              [routerLink]="home()"
              class="flex transition-colors hover:text-foreground"
              aria-label="Inicio"
              title="Inicio"
            >
              <ng-icon [svg]="icons.home" />
            </a>
          </li>
          <li aria-hidden="true" class="flex shrink-0">
            <ng-icon [svg]="icons.separator" />
          </li>
        }
        @for (crumb of crumbs(); track $index; let last = $last) {
          <li class="flex min-w-0 items-center gap-1.5" [class.shrink-0]="!last">
            @if (crumb.icon) {
              <ng-icon [svg]="crumb.icon" class="shrink-0" aria-hidden="true" />
            }
            @if (crumb.link && !last) {
              <a [routerLink]="crumb.link" class="transition-colors hover:text-foreground">
                {{ crumb.label }}
              </a>
            } @else {
              <span class="truncate font-medium text-foreground" aria-current="page">
                {{ crumb.label }}
              </span>
            }
          </li>
          @if (!last) {
            <li aria-hidden="true" class="flex shrink-0">
              <ng-icon [svg]="icons.separator" />
            </li>
          }
        }
      </ol>
    </nav>

    @if (actions(); as actions) {
      <div class="ms-auto flex shrink-0 items-center gap-2">
        <ng-container [ngTemplateOutlet]="actions" />
      </div>
    }
  `,
})
export class TopBar {
  /** Inicio del área: la miga padre de las páginas que no tienen otra. */
  readonly home = input.required<string>();

  protected readonly crumbs = inject(Breadcrumbs).items;
  protected readonly actions = inject(TopBarActionsSlot).template;

  /** Si alguna miga anterior a la actual enlaza a una página padre. */
  protected readonly hasParent = computed(() =>
    this.crumbs()
      .slice(0, -1)
      .some((c) => c.link),
  );

  protected readonly icons = {
    home: lucideHouse,
    separator: lucideChevronRight,
  };
}
