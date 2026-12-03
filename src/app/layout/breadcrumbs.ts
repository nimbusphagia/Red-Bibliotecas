import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';

/** Un paso de las migas. Sin `link` es la página actual. */
export interface Crumb {
  label: string;
  link?: string;
  /** SVG de @ng-icons/lucide. */
  icon?: string;
}

/** Las migas de la página abierta; las muestra la barra superior del layout. */
@Injectable({ providedIn: 'root' })
export class Breadcrumbs {
  readonly items = signal<readonly Crumb[]>([]);

  /** Si alguna miga anterior a la actual enlaza a una página padre. Sin ella no hay barra. */
  readonly hasParent = computed(() =>
    this.items()
      .slice(0, -1)
      .some((c) => c.link),
  );
}

/**
 * Pone las migas de la página mientras está abierta (se recalculan si cambian
 * las señales que lee `crumbs`) y las quita al salir, si la página siguiente no
 * puso ya las suyas. Se llama al construirla.
 */
export function setBreadcrumbs(crumbs: () => readonly Crumb[]): void {
  const { items } = inject(Breadcrumbs);
  let own: readonly Crumb[] = [];
  effect(() => items.set((own = crumbs())));
  inject(DestroyRef).onDestroy(() => {
    if (items() === own) items.set([]);
  });
}
