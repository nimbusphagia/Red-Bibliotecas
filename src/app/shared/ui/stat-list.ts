import { Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

export interface Stat<K extends string> {
  key: K;
  label: string;
  icon: string;
  /** Color CSS del icono: `ng-icon` ignora las clases de color de Tailwind. */
  color?: string;
}

/** Cifras de la cabecera de una página: icono y número (el nombre, en un tooltip). */
@Component({
  selector: 'app-stat-list',
  imports: [HlmSkeletonImports, HlmTooltipImports, NgIcon],
  host: { class: 'ms-auto' },
  template: `
    <dl class="flex flex-wrap gap-x-4 gap-y-2" [attr.aria-label]="label()">
      @for (s of stats(); track s.key) {
        <div class="flex items-center gap-2 text-muted-foreground" [hlmTooltip]="s.label">
          <ng-icon [svg]="s.icon" class="shrink-0 text-base" [color]="s.color" aria-hidden="true" />
          <!-- El nombre, para lectores de pantalla; a la vista, en el tooltip. -->
          <dt class="sr-only">{{ s.label }}</dt>
          <dd class="text-sm tabular-nums">
            @if (values(); as value) {
              {{ value[s.key].toLocaleString('es') }}
            } @else {
              <div hlmSkeleton class="h-4 w-8"></div>
            }
          </dd>
        </div>
      }
    </dl>
  `,
})
export class StatList<K extends string> {
  readonly label = input.required<string>();
  readonly stats = input.required<Stat<K>[]>();
  /** Sin valores, cargando. */
  readonly values = input.required<Record<K, number> | undefined>();
}
