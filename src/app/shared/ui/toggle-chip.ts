import { Directive, input } from '@angular/core';
import { classes } from '@spartan-ng/helm/utils';

/**
 * Chip que se marca, como los filtros de una lista: va con `hlmBadge variant="outline"` y el
 * `aria-pressed` o `aria-checked` que toque.
 */
@Directive({ selector: 'button[appToggleChip]' })
export class ToggleChip {
  readonly pressed = input.required<boolean>();
  /** Sin marcar y con error, p. ej. un campo obligatorio. */
  readonly invalid = input(false);

  constructor() {
    classes(() => [
      'h-7 px-2.5 hover:bg-accent hover:text-accent-foreground',
      this.pressed()
        ? // Más oscuro que el hover de los sin marcar, para que el texto claro contraste.
          'border-primary bg-secondary text-secondary-foreground hover:bg-secondary hover:text-secondary-foreground'
        : this.invalid()
          ? 'border-destructive text-foreground/80'
          : 'border-foreground/35 text-foreground/80',
    ]);
  }
}
