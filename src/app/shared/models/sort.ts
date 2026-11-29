export type SortDirection = 'asc' | 'desc';

export interface SortOption<K extends string> {
  key: K;
  label: string;
  /** Dirección al elegir esta opción por primera vez. */
  defaultDir: SortDirection;
}

export interface Sort<K extends string> {
  by: K;
  dir: SortDirection;
}
