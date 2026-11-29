import { computed, effect, signal, untracked, type Signal } from '@angular/core';

/** Tamaño de página de las listas. */
export const PAGE_SIZE = 20;

/** Una página de resultados y el total sin paginar. */
export interface Page<T> {
  items: T[];
  total: number;
}

export interface List<T> {
  readonly items: Signal<readonly T[]>;
  readonly total: Signal<number>;
  readonly loading: Signal<boolean>;
  readonly error: Signal<unknown>;
  /** Vuelve a cargar con los mismos parámetros. */
  reload(): void;
}

/**
 * Lista cargada desde el backend. Cuando cambia `params` vuelve a cargar; las
 * respuestas de pedidos viejos se descartan. Requiere contexto de inyección.
 *
 * ```ts
 * readonly list = list({
 *   params: () => ({ search: this.query() }),
 *   loader: (params) => this.books.list(params),
 * });
 * ```
 */
export function list<T, P>(options: {
  params: () => P;
  loader: (params: P) => Promise<Page<T>>;
}): List<T> {
  const params = computed(options.params);
  const items = signal<readonly T[]>([]);
  const total = signal(0);
  const loading = signal(true);
  const error = signal<unknown>(null);
  let generation = 0;

  const load = async () => {
    const mine = ++generation;
    loading.set(true);
    try {
      const page = await options.loader(params());
      if (mine !== generation) return;
      items.set(page.items);
      total.set(page.total);
      error.set(null);
    } catch (e) {
      if (mine === generation) error.set(e);
    } finally {
      if (mine === generation) loading.set(false);
    }
  };

  effect(() => {
    params();
    untracked(() => void load());
  });

  return {
    items: items.asReadonly(),
    total: total.asReadonly(),
    loading: loading.asReadonly(),
    error: error.asReadonly(),
    reload: () => void load(),
  };
}
