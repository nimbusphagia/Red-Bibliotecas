import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { hue } from './hues';

/**
 * El icono del label de un campo, en un círculo con borde: gris mientras está
 * vacío y, lleno, de un tono de la paleta (`hue`, como los de la ficha del libro).
 * `<app-field-icon [svg]="icons.title" [filled]="!!title" [hue]="0" />`.
 */
@Component({
  selector: 'app-field-icon',
  imports: [NgIcon],
  host: {
    class:
      'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs transition-colors',
    '[class]': 'tone()',
    'aria-hidden': 'true',
  },
  template: `<ng-icon [svg]="svg()" />`,
})
export class FieldIcon {
  /** SVG de @ng-icons/lucide. */
  readonly svg = input.required<string>();
  readonly filled = input(false);
  readonly hue = input(0);

  protected readonly tone = computed(() =>
    this.filled() ? hue(this.hue()) : 'text-muted-foreground',
  );
}
