/**
 * Valor elegible que viene del backend (autor, editorial...). `detail`
 * acompaña a la etiqueta; `caption` es información secundaria.
 */
export interface Option<Id extends string | number = number> {
  id: Id;
  label: string;
  detail?: string;
  caption?: string;
}
