import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { Breadcrumbs } from './breadcrumbs';
import { TopBarActionsSlot } from './top-bar-actions';

/**
 * Franja de arriba del contenido: las migas de la página y, a la derecha, sus
 * acciones (`appTopBarActions`). Solo sale en páginas con padre.
 * En móvil lleva también el botón que abre el menú.
 */
@Component({
  selector: 'app-top-bar',
  imports: [HlmSidebarImports, NgIcon, NgTemplateOutlet, RouterLink],
  host: { class: 'flex h-12 shrink-0 items-center gap-1.5 border-b bg-top-bar px-6 md:px-10' },
  template: `
    <button hlmSidebarTrigger class="md:hidden" aria-label="Abrir menú"></button>

    <nav aria-label="Migas de pan" class="min-w-0 ps-1">
      <ol class="flex min-w-0 items-center gap-2.5 text-sm text-muted-foreground">
        @for (crumb of crumbs(); track $index; let last = $last) {
          <li class="flex min-w-0 items-center gap-1.5" [class.shrink-0]="!last">
            @if (crumb.icon) {
              <ng-icon [svg]="crumb.icon" class="shrink-0" aria-hidden="true" />
            }
            @if (crumb.link && !last) {
              <a
                [routerLink]="crumb.link"
                [state]="{ from: crumb.from }"
                class="transition-colors hover:text-foreground"
              >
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
  private readonly items = inject(Breadcrumbs).items;
  /** Cada una lleva a su página con las anteriores como origen (`originCrumbs`). */
  protected readonly crumbs = computed(() =>
    this.items().map((crumb, i, all) => ({ ...crumb, from: all.slice(0, i) })),
  );
  protected readonly actions = inject(TopBarActionsSlot).template;

  protected readonly icons = {
    separator: lucideChevronRight,
  };
}
