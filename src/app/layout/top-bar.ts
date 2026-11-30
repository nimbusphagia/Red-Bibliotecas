import { Location, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowLeft, lucideChevronRight, lucideHouse } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { Breadcrumbs } from './breadcrumbs';
import { TopBarActionsSlot } from './top-bar-actions';

/**
 * Franja de arriba del contenido: botón para volver y separador (si hay adónde;
 * si no, el inicio del área como miga padre), las migas de la página y, a la
 * derecha, sus acciones (`appTopBarActions`).
 * En móvil lleva también el botón que abre el menú.
 */
@Component({
  selector: 'app-top-bar',
  imports: [HlmButtonImports, HlmSidebarImports, NgIcon, NgTemplateOutlet, RouterLink],
  host: { class: 'flex h-14 shrink-0 items-center gap-1.5 border-b bg-surface px-6 md:px-10' },
  template: `
    <button hlmSidebarTrigger class="md:hidden" aria-label="Abrir menú"></button>
    @if (canGoBack()) {
      <button
        hlmBtn
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Volver"
        title="Volver"
        (click)="back()"
      >
        <ng-icon [svg]="icons.back" />
      </button>
      <div class="-ms-1 h-4 w-px bg-border" aria-hidden="true"></div>
    }

    <nav aria-label="Migas de pan" class="min-w-0 ps-1">
      <ol class="flex min-w-0 items-center gap-2.5 text-sm text-muted-foreground">
        <!-- Sin adónde volver, el inicio del área hace de miga padre. -->
        @if (!canGoBack()) {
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
              <!-- En las páginas de las que no se vuelve, solo el icono (el nombre, para lectores de pantalla). -->
              <span
                class="truncate"
                [class]="canGoBack() ? 'font-medium text-foreground' : 'sr-only'"
                aria-current="page"
              >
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
  /** Inicio del área: la miga padre cuando no hay adónde volver. */
  readonly home = input.required<string>();

  private readonly router = inject(Router);
  private readonly location = inject(Location);
  protected readonly crumbs = inject(Breadcrumbs).items;
  protected readonly actions = inject(TopBarActionsSlot).template;

  /** La miga anterior con enlace: adónde se vuelve si no hay historial en la app. */
  private readonly parent = computed(
    () =>
      this.crumbs()
        .slice(0, -1)
        .reverse()
        .find((c) => c.link)?.link,
  );
  /** Si se llegó navegando dentro de la app (y no abriendo el enlace directo). */
  private readonly hasHistory = computed(
    () => !!this.router.lastSuccessfulNavigation()?.previousNavigation,
  );
  protected readonly canGoBack = computed(() => this.hasHistory() || !!this.parent());

  /** Vuelve atrás en el historial si se llegó navegando; si no, a la miga anterior. */
  protected back(): void {
    if (this.hasHistory()) this.location.back();
    else this.router.navigateByUrl(this.parent()!);
  }

  protected readonly icons = {
    back: lucideArrowLeft,
    home: lucideHouse,
    separator: lucideChevronRight,
  };
}
