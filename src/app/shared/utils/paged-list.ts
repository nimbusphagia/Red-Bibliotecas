import { computed, effect, type ElementRef, linkedSignal, resource } from '@angular/core';
import type { Page } from '../models';

const PAGE_SIZE = 20;
/** Espera antes de pedirla: muestra el loader y espacia las llamadas al hacer scroll. */
const MORE_DELAY = 500;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface PagedListOptions<C, T> {
  /** Búsqueda, filtros y orden; con `undefined` no se pide nada. */
  criteria: () => C | undefined;
  load: (criteria: C & { limit: number; offset: number }) => Promise<Page<T>>;
  /** Fila del final de la lista (con su loader o botón), mientras haya más páginas. */
  end: () => ElementRef<HTMLElement> | undefined;
  /**
   * Si al pasar de `previous` a `next` se siguen viendo los resultados anteriores
   * mientras llegan los nuevos; si no, se vacía. Sin él, siempre.
   */
  keep?: (previous: C, next: C) => boolean;
}

/** Lista que pide más páginas al llegar al final. Requiere contexto de inyección. */
export function pagedList<C extends object, T extends { id: number }>({
  criteria,
  load,
  end,
  keep,
}: PagedListOptions<C, T>) {
  /** La primera página. Las siguientes se suman en `extra` y se descartan cuando esta cambia. */
  const first = resource({
    params: criteria,
    loader: ({ params }) => load({ ...params, limit: PAGE_SIZE, offset: 0 }),
  });
  /**
   * La última primera página que llegó. Mientras se carga otra se queda la
   * anterior (si `keep` lo dice), en vez de vaciar la lista y mostrar el esqueleto
   * en cada búsqueda.
   */
  const page = linkedSignal<
    { params: C | undefined; value: Page<T> | undefined },
    Page<T> | undefined
  >({
    source: () => ({
      params: criteria(),
      value: first.status() === 'resolved' ? first.value() : undefined,
    }),
    computation: ({ params, value }, previous) => {
      if (value || !keep) return value ?? previous?.value;
      const before = previous?.source.params;
      return before && params && keep(before, params) ? previous.value : undefined;
    },
  });
  const extra = linkedSignal<unknown, T[]>({ source: page, computation: () => [] });
  const more = linkedSignal<unknown, 'idle' | 'loading' | 'error'>({
    source: page,
    computation: () => 'idle',
  });
  /** Los cambiados con `patch`, por id. */
  const patched = linkedSignal<unknown, ReadonlyMap<number, T>>({
    source: page,
    computation: () => new Map(),
  });
  const items = computed(() =>
    [...(page()?.items ?? []), ...extra()].map((i) => patched().get(i.id) ?? i),
  );
  const hasMore = computed(() => items().length < (page()?.total ?? 0));

  const loadMore = async () => {
    // Con otra búsqueda en camino, la página siguiente sería de la anterior.
    if (more() === 'loading' || first.isLoading()) return;
    const current = page();
    const params = criteria();
    if (!params) return;
    more.set('loading');
    try {
      await delay(MORE_DELAY);
      if (current !== page()) return;
      const next = await load({ ...params, limit: PAGE_SIZE, offset: items().length });
      // Si mientras tanto cambió la búsqueda (o se recargó), esta página ya no sirve.
      if (current !== page()) return;
      // Sin repetidos por si la lista cambió entre páginas.
      const seen = new Set(items().map((i) => i.id));
      extra.update((list) => [...list, ...next.items.filter((i) => !seen.has(i.id))]);
      more.set('idle');
    } catch {
      if (current === page()) more.set('error');
    }
  };

  /**
   * Al entrar en pantalla la fila del final, pide más; no tras un error, para
   * no reintentar solo con cada scroll.
   */
  effect((onCleanup) => {
    const row = end()?.nativeElement;
    if (!row) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && more() === 'idle' && hasMore()) loadMore();
    });
    observer.observe(row);
    onCleanup(() => observer.disconnect());
  });

  return {
    items,
    hasMore,
    /** Estado de la siguiente página. */
    more: more.asReadonly(),
    loadMore,
    /** Si ya llegó alguna página que mostrar. */
    loaded: computed(() => page() !== undefined),
    isLoading: first.isLoading,
    error: first.error,
    reload: () => first.reload(),
    /** Cambia un elemento sin volver a pedir la lista. */
    patch: (item: T) => patched.update((map) => new Map(map).set(item.id, item)),
  };
}
