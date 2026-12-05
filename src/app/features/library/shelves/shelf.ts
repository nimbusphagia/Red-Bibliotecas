export interface Shelf {
  id: number;
  name: string;
  description: string | null;
  /** El general de la biblioteca, donde van los ejemplares si no se dice otro. */
  default: boolean;
}

export interface ShelfStats {
  total: number;
}

export interface ShelfForm {
  name: string;
  description: string | null;
}
