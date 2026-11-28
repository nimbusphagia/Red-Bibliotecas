import {
  booleanAttribute,
  Component,
  computed,
  Directive,
  InjectionToken,
  input,
} from '@angular/core';
import type { LucideIconInput } from '@lucide/angular';
import { Icon } from './icon';
import { Text } from './text';

/**
 * Fondo de un contenedor (rounded-2xl). Con `inset` o `row` es el fondo de
 * una fila o control dentro de él (rounded-lg).
 */
@Directive({
  selector: '[appSurface]',
  host: { '[class]': 'classes()' },
})
export class Surface {
  /** Nivel 2 dentro de un contenedor: campos, celdas. */
  readonly inset = input(false, { transform: booleanAttribute });
  /** Fila de ItemList con gap: fondo opcional `bg-row`. */
  readonly row = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(() =>
    this.inset()
      ? 'bg-inset rounded-lg'
      : this.row()
        ? 'bg-row rounded-lg'
        : 'bg-surface rounded-2xl',
  );
}

/** Dentro de un Panel (sección con encabezado): las listas van más compactas. */
export const IN_SECTION = new InjectionToken<boolean>('IN_SECTION', { factory: () => false });

/** Surface con encabezado (título y acción opcional en el slot `[lead]`). */
@Component({
  selector: 'app-panel',
  imports: [Icon, Text],
  hostDirectives: [Surface],
  providers: [{ provide: IN_SECTION, useValue: true }],
  host: { class: 'flex flex-col gap-2 p-5' },
  template: `
    @if (title()) {
      <div class="mb-2 flex items-center justify-between gap-4">
        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-2">
            @if (icon(); as icon) {
              <app-icon [icon]="icon" size="lg" stroke="sm" />
            }
            <h2 appText="section" [class]="titleClass()">{{ title() }}</h2>
          </div>
          @if (subtitle()) {
            <p appText="caption">{{ subtitle() }}</p>
          }
        </div>
        <!-- Margen negativo: el lead (p. ej. un botón) no agranda el encabezado,
          así el título queda igual con o sin acción. -->
        <div class="-my-2 flex flex-1 justify-end">
          <ng-content select="[lead]" />
        </div>
      </div>
    }
    <ng-content />
  `,
})
export class Panel {
  readonly title = input<string>();
  readonly subtitle = input<string>();
  readonly icon = input<LucideIconInput>();
  readonly titleClass = input<string>();
}
