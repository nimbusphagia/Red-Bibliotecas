import { Component, input } from '@angular/core';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';

/**
 * Cabecera de una página del layout: título, descripción y acciones (contenido
 * proyectado, junto al título). En móvil lleva el botón que abre el menú, que
 * ahí no se ve.
 */
@Component({
  selector: 'app-page-header',
  imports: [HlmSidebarImports],
  host: { class: 'flex flex-wrap items-center gap-x-4 gap-y-3' },
  template: `
    <button hlmSidebarTrigger class="-ms-2 md:hidden" aria-label="Abrir menú"></button>
    <div class="min-w-0">
      <h1 class="text-2xl font-semibold tracking-tight">{{ title() }}</h1>
      @if (description(); as description) {
        <p class="text-sm text-muted-foreground">{{ description }}</p>
      }
    </div>
    <ng-content />
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly description = input<string>();
}
