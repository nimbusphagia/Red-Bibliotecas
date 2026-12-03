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
