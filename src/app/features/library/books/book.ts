import { lucideBuilding2, lucideGlobe } from '@ng-icons/lucide';
import type { Copy } from '../copies/copy';
import type { Option, SortDirection } from '../../../shared/models';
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
  publisher: { id: number; name: string } | null;
  collection: Volume | null;
  series: Volume | null;
  category: { id: number; name: string } | null;
  subcategory: { id: number; name: string } | null;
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

/** Un ejemplar de un libro en la biblioteca, con su estante. */
export interface BookCopy extends Copy {
  libraryName: string;
  shelfId: number;
  shelfName: string;
}

/** Datos editables de un libro, con lo elegido del backend como opciones. */
export interface BookForm {
  title: string;
  description: string;
  writers: Option[];
  illustrators: Option[];
  translators: Option[];
  editors: Option[];
  publisher: Option | null;
  collection: Option | null;
  collectionVolume: number | null;
  series: Option | null;
  seriesVolume: number | null;
  category: Option | null;
  subcategory: Option | null;
  /** ISO 3166 alfa-2. */
  country: string;
  publicationYear: number | null;
  pageCount: number | null;
  isbn: string;
  deweyNumber: string;
  tags: Option[];
}

/** Partes de las que se arma un tejuelo. */
export type LabelPart =
  | 'CATEGORY'
  | 'SUBCATEGORY'
  | 'DEWEY'
  | 'AUTHOR_LETTERS'
  | 'AUTHOR_MALAGA'
  | 'TITLE'
  | 'COLLECTION_VOLUME'
  | 'SERIES_VOLUME'
  | 'COPY_NUMBER';

/** Una parte del patrón de tejuelo, con lo que se puede poner en ella. */
export interface LabelPartOption {
  part: LabelPart;
  required: boolean;
  /** Admite un valor escrito a mano (solo bibliotecarios). */
  editable: boolean;
  /** El del patrón o, si aún no hay, el que tomaría. */
  value: string | null;
  /** Los que salen de los datos del libro: el base y sus alternativas. */
  derived: string[];
  /** Códigos Málaga sugeridos, para el autor. */
  suggestions: Option<string>[];
}

/** El patrón de tejuelo del libro en una biblioteca, o el que tendría. */
export interface LabelPattern {
  /** Si ya lo tiene; si no, las partes son lo que se le pondría. */
  existing: boolean;
  parts: LabelPartOption[];
  /** El del próximo ejemplar. */
  text: string;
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
  /** Los conteos de ejemplares, de ella. */
  libraryId: number;
  /** Solo los libros con ejemplares en la biblioteca. */
  stocked: boolean;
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
/** Ejemplares de un libro en una biblioteca, contados como en la lista. */
export interface BookStock {
  /** Todos sus ejemplares. */
  copies: number;
  loaned: number;
  damaged: number;
  /** Con el tejuelo desactualizado. */
  outdatedLabels: number;
}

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

/** Catálogo del que es un libro: el compartido (global) o el de la institución (local). */
export const catalogOf = (shared: boolean) =>
  shared ? { label: 'Global', icon: lucideGlobe } : { label: 'Local', icon: lucideBuilding2 };
