import type { SortDirection } from '../../../shared/models';

export type BookSort = 'title' | 'author' | 'publisher';

/**
 * Un libro tal como lo muestra la lista del catálogo (`BookSummaryResponse`
 * de SpringLMS, con `shared` en lugar de `institutionId`).
 */
export interface BookListItem {
  id: number;
  title: string;
  /** El autor principal (primer escritor) como «Nombre Apellidos». */
  authorName: string | null;
  publisherName: string | null;
  isbn: string | null;
  /** Del catálogo compartido de la organización; si no, propio de la institución. */
  shared: boolean;
  active: boolean;
}

export interface BookListParams {
  search?: string;
  /** Colaborador en cualquier rol (escritor, ilustrador, traductor o editor). */
  authorId?: number;
  publisherId?: number;
  collectionId?: number;
  seriesId?: number;
  categoryId?: number;
  subcategoryId?: number;
  sortBy: BookSort;
  sortDir: SortDirection;
  limit: number;
  offset: number;
}

/** Nombre como en un catálogo: «Apellidos, Nombre» (o solo el nombre si no hay apellidos). */
export const catalogName = (p: { firstName: string; lastName: string | null }) =>
  [p.lastName, p.firstName].filter(Boolean).join(', ');
