import { DestroyRef, Directive, inject, Injectable, signal, TemplateRef } from '@angular/core';

/** Las acciones de la página abierta; las muestra la barra superior, a la derecha. */
@Injectable({ providedIn: 'root' })
export class TopBarActionsSlot {
  readonly template = signal<TemplateRef<unknown> | null>(null);
}

/**
 * Lleva su contenido a la barra superior mientras la página está abierta
 * (la barra solo sale en páginas con padre):
 * `<ng-template appTopBarActions>...</ng-template>`. Se pinta allí pero sigue
 * siendo de la página (bindings y rutas relativas incluidas).
 */
@Directive({ selector: 'ng-template[appTopBarActions]' })
export class TopBarActions {
  constructor() {
    const { template } = inject(TopBarActionsSlot);
    const own = inject(TemplateRef);
    template.set(own);
    inject(DestroyRef).onDestroy(() => {
      if (template() === own) template.set(null);
    });
  }
}
