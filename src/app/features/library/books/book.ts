import type { SortDirection } from '../../../shared/models';
import { roman } from '../../../shared/utils/roman';

export type BookSort = 'title' | 'author' | 'publisher';

/** Colección o serie con el número del libro en ella. */
export interface Volume {
  id: number;
  name: string;
  volume: number | null;
}

/**
 * Un libro tal como lo muestra la lista del catálogo (`BookSummaryResponse`
 * de SpringLMS, con `shared` en lugar de `institutionId`).
 */
export interface BookListItem {
  id: number;
  title: string;
  /** Los primeros colaboradores, en orden, con el nombre como «Nombre Apellidos». */
  contributors: { id: number; name: string }[];
  /** Total de colaboradores; puede ser más que los de `contributors`. */
  contributorCount: number;
  publisherName: string | null;
  collection: Volume | null;
  series: Volume | null;
  isbn: string | null;
  /** Ejemplares de la institución; `null` fuera del catálogo de una institución. */
  copies: number | null;
  /** Ejemplares de la institución dañados (en estanterías de reparación). */
  damagedCopies: number;
  /** Ejemplares cuyo tejuelo puesto ya no coincide con el que toca. */
  outdatedLabels: number;
  /** Del catálogo compartido de la organización; si no, propio de la institución. */
  shared: boolean;
  active: boolean;
}

export type CopyStatus = 'AVAILABLE' | 'ON_LOAN' | 'LOST' | 'DISCARDED' | 'TRANSFERRED';

/**
 * Estado del tejuelo según lo puesto en el ejemplar y lo que da el patrón del
 * libro para su número.
 */
export type LabelState = 'NO_PATTERN' | 'UNLABELLED' | 'LABELLED' | 'OUTDATED';

/** Un ejemplar de un libro en una de las bibliotecas de la institución. */
export interface BookCopy {
  id: number;
  copyNumber: number;
  libraryName: string;
  shelfName: string;
  status: CopyStatus;
  /** En una estantería de reparación. */
  damaged: boolean;
  label: {
    state: LabelState;
    /** El que toca según el patrón; `null` sin patrón. */
    text: string | null;
    /** El que tiene puesto; `null` si no tiene. */
    placedText: string | null;
  };
}

/** El nombre y el número en romanos detrás, si lo tiene: `Serie III`. */
export const volumeName = (v: Volume) =>
  v.volume == null ? v.name : `${v.name} ${roman(v.volume)}`;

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

/** Todos los datos de un libro (`BookResponse` de SpringLMS). */
export interface BookDetail {
  id: number;
  title: string;
  description: string | null;
  /** Colaboradores por rol, con el nombre como «Nombre Apellidos». */
  writers: string[];
  illustrators: string[];
  translators: string[];
  editors: string[];
  publisherName: string | null;
  collection: Volume | null;
  series: Volume | null;
  category: string | null;
  subcategory: string | null;
  country: string | null;
  publicationYear: number | null;
  pageCount: number | null;
  isbn: string | null;
  deweyNumber: string | null;
  tags: string[];
  shared: boolean;
}
