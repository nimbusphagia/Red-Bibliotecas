import type { Copy } from '../copies/copy';

export interface Shelf {
  id: number;
  libraryId: number;
  name: string;
  description: string | null;
  /** El general de la biblioteca, donde van los ejemplares si no se dice otro. */
  default: boolean;
  /** Los que siguen en el inventario, como en la página de un libro. */
  copies: number;
  /** En una estantería de reparación. */
  damagedCopies: number;
  /** Con el tejuelo que no es el que toca. */
  outdatedLabels: number;
}

/** Un ejemplar guardado en un estante, con su libro y el ISBN de este. */
export interface ShelfCopy extends Copy {
  bookId: number;
  bookTitle: string | null;
  isbn: string | null;
}

/** Los que SpringLMS deja mover de una vez. */
export const MAX_MOVED = 100;

export interface ShelfStats {
  total: number;
}

export interface ShelfForm {
  name: string;
  description: string | null;
}
