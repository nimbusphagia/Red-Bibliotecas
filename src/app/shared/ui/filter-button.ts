import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleX, lucideSlidersHorizontal } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';

/** Botón que abre el diálogo de filtros de una lista, con cuántos hay puestos. */
@Component({
  selector: 'app-filter-button',
  imports: [HlmBadgeImports, HlmButtonImports, NgIcon],
  host: { class: 'flex shrink-0' },
  template: `
    <button
      hlmBtn
      type="button"
      variant="outline"
      size="icon-sm"
      class="relative size-7"
      [attr.aria-label]="count() > 0 ? 'Filtros (' + count() + ' activos)' : 'Filtros'"
      title="Filtros"
      (click)="opened.emit()"
    >
      <ng-icon [svg]="icon" />
      @if (count() > 0) {
        <span
          hlmBadge
          aria-hidden="true"
          class="absolute -end-1.5 -top-1.5 h-4 min-w-4 px-1 tabular-nums"
        >
          {{ count() }}
        </span>
      }
    </button>
  `,
})
export class FilterButton {
  readonly count = input.required<number>();
  readonly opened = output<void>();
  protected readonly icon = lucideSlidersHorizontal;
}

/** Un filtro puesto, con su nombre y su valor; al pulsarlo se quita. */
@Component({
  selector: 'app-filter-chip',
  imports: [HlmBadgeImports, NgIcon],
  host: { class: 'flex max-w-full' },
  template: `
    <button
      hlmBadge
      type="button"
      variant="outline"
      class="h-7 max-w-full border-primary/60 px-2.5 hover:bg-accent hover:text-accent-foreground"
      [attr.aria-label]="'Quitar filtro ' + name() + ': ' + label()"
      (click)="removed.emit()"
    >
      <ng-icon [svg]="icon() ?? removeIcon" class="text-muted-foreground" aria-hidden="true" />
      <span class="text-muted-foreground">{{ name() }}:</span>
      <span class="truncate">{{ label() }}</span>
    </button>
  `,
})
export class FilterChip {
  readonly name = input.required<string>();
  readonly label = input.required<string>();
  /** Icono del dato filtrado, en lugar de la equis. */
  readonly icon = input<string>();
  readonly removed = output<void>();
  protected readonly removeIcon = lucideCircleX;
}
