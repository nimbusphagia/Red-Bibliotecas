/** Una página de resultados y el total sin paginar. */
export interface Page<T> {
  items: T[];
  total: number;
}

/** Página de Spring Data (`PagedModel`). */
export interface PagedModel<T> {
  content: T[];
  page: { size: number; number: number; totalElements: number; totalPages: number };
}

/** `page` y `size` de Spring para pedir `limit` desde `offset`, un múltiplo de `limit`. */
export const pageParams = ({ limit, offset }: { limit: number; offset: number }) => ({
  page: Math.floor(offset / limit),
  size: limit,
});

/** Una página de Spring como `Page`, con cada elemento pasado por `map`. */
export function toPage<T>(model: PagedModel<T>): Page<T>;
export function toPage<R, T>(model: PagedModel<R>, map: (r: R) => T): Page<T>;
export function toPage<R, T>(model: PagedModel<R>, map?: (r: R) => T) {
  return {
    items: map ? model.content.map(map) : model.content,
    total: model.page.totalElements,
  };
}
