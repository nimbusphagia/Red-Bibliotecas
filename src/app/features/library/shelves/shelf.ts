import type { Status } from '../../../shared/ui/status-badge';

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

/** Un ejemplar guardado en un estante. */
export interface ShelfCopy {
  id: number;
  bookId: number;
  bookTitle: string | null;
  copyNumber: number;
  /** El tejuelo que tiene puesto o, sin él, el que toca; `null` sin patrón. */
  label: string | null;
}

export interface ShelfStats {
  total: number;
}

export interface ShelfForm {
  name: string;
  description: string | null;
}

/** Badge del estante general, en la tarjeta y en el detalle. */
export const GENERAL_SHELF: Status = {
  label: 'General',
  description: 'Donde van los ejemplares nuevos si no se elige otro estante.',
};
