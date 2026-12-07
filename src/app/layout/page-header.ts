import { Component, inject, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { Breadcrumbs } from './breadcrumbs';

/**
 * Cabecera de una página del layout: icono (opcional), título, descripción y
 * acciones (contenido proyectado, junto al título). Lo marcado con
 * `pageLead` va a la izquierda del título y la descripción (en lugar del icono), lo marcado con
 * `pageTitleAddon`, dentro del título, detrás del texto, y lo marcado con `pageDescription`,
 * debajo, en lugar de (o tras) la descripción. En móvil lleva el botón que abre el menú, que ahí no se ve, salvo que la página
 * tenga padre: entonces va en la barra de arriba.
 */
@Component({
  selector: 'app-page-header',
  imports: [HlmSidebarImports, NgIcon],
  // `title` es un input; sin esto queda también como atributo y sale de tooltip.
  host: { class: 'flex flex-wrap items-center gap-x-4 gap-y-3', '[attr.title]': 'null' },
  template: `
    @if (!hasParent()) {
      <button hlmSidebarTrigger class="-ms-2 md:hidden" aria-label="Abrir menú"></button>
    }
    <div class="flex min-w-0 items-end gap-3">
      <ng-content select="[pageLead]" />
      <div class="flex min-w-0 flex-col justify-end">
        <h1 class="flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
          @if (icon(); as icon) {
            <ng-icon [svg]="icon" class="shrink-0" aria-hidden="true" />
          }
          {{ title() }}
          <ng-content select="[pageTitleAddon]" />
        </h1>
        @if (description(); as description) {
          <p class="mt-1 text-sm text-muted-foreground">{{ description }}</p>
        }
        <ng-content select="[pageDescription]" />
      </div>
    </div>
    <ng-content />
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly description = input<string>();
  /** SVG de @ng-icons/lucide: el de la ruta, junto al título. */
  readonly icon = input<string>();

  protected readonly hasParent = inject(Breadcrumbs).hasParent;
}
