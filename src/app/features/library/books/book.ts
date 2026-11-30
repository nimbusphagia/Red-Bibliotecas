import type { SortDirection } from '../../../shared/models';
import { roman } from '../../../shared/utils/roman';

export type BookSort = 'title' | 'author' | 'publisher';

/** Colección o serie con el número del libro en ella. */
export interface Volume {
  id: number;
  name: string;
  volume: number | null;
}

/** Colaborador de un libro, con el nombre como «Nombre Apellidos». */
export interface Contributor {
  id: number;
  name: string;
}

/**
 * Un libro de la lista del catálogo con todos sus datos (`BookResponse` de
 * SpringLMS, con `shared` en lugar de `institutionId`) y el recuento de sus
 * ejemplares.
 */
export interface BookListItem {
  id: number;
  title: string;
  description: string | null;
  /** Colaboradores por rol, en orden. */
  writers: Contributor[];
  illustrators: Contributor[];
  translators: Contributor[];
  editors: Contributor[];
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
  shelfId: number;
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

export interface Shelf {
  id: number;
  name: string;
  /** El general de la biblioteca. */
  default: boolean;
}

/** Motivos de un ingreso de ejemplares. */
export type EntryReason = 'PURCHASE' | 'DONATION' | 'OTHER';

/** Ingreso de ejemplares de un libro. */
export interface CopyEntry {
  quantity: number;
  reason: EntryReason;
  shelfId: number;
}

/** El nombre y el número en romanos detrás, si lo tiene: `Serie III`. */
export const volumeName = (v: Volume) =>
  v.volume == null ? v.name : `${v.name} ${roman(v.volume)}`;

export interface BookListParams {
  /** Solo los libros con ejemplares en ella, y los conteos, de ella. */
  libraryId: number;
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

/** Nombre en el orden normal: «Nombre Apellidos». */
export const fullName = (p: { firstName: string; lastName: string | null }) =>
  [p.firstName, p.lastName].filter(Boolean).join(' ');

/** Los nombres seguidos: «Ana Pérez, Luis Gil». */
export const names = (people: Contributor[]) => people.map((p) => p.name).join(', ');

/** Cifras del catálogo en la biblioteca de trabajo. */
export interface CatalogStats {
  /** Libros con ejemplares en ella. */
  books: number;
  /** Todos sus ejemplares. */
  copies: number;
  /** Los que se pueden prestar. */
  available: number;
  /** Ejemplares dañados. */
  damaged: number;
  /** Ejemplares con el tejuelo desactualizado. */
  outdatedLabels: number;
}
