import { HttpErrorResponse } from '@angular/common/http';
import type { LabelPart, LabelPattern } from './book';

export const PART_LABEL: Record<LabelPart, string> = {
  CATEGORY: 'Categoría',
  SUBCATEGORY: 'Subcategoría',
  DEWEY: 'Dewey',
  AUTHOR_LETTERS: 'Letras del autor',
  AUTHOR_MALAGA: 'Código Málaga',
  TITLE: 'Título',
  COLLECTION_VOLUME: 'Volumen de la colección',
  SERIES_VOLUME: 'Volumen de la serie',
  COPY_NUMBER: 'Número de ejemplar',
};

export type LabelValues = Partial<Record<LabelPart, string>>;

/** Los volúmenes los pone el libro: no se eligen en el patrón. */
const FROM_BOOK = new Set<LabelPart>(['COLLECTION_VOLUME', 'SERIES_VOLUME']);

/** Las partes que salen en el formulario del patrón. */
export const formParts = (p: LabelPattern) => p.parts.filter((part) => !FROM_BOOK.has(part.part));

/** Lo que tiene (o tendría) cada parte del patrón. */
export const valuesOf = (p: LabelPattern | undefined): LabelValues =>
  Object.fromEntries((p?.parts ?? []).map((part) => [part.part, part.value ?? '']));

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** El `code` de un problem+json de SpringLMS. */
export const problem = (error: unknown): { code?: string; errors?: Record<string, string> } =>
  error instanceof HttpErrorResponse && typeof error.error === 'object' && error.error
    ? error.error
    : {};

export const labelError = (error: unknown) => {
  const p = problem(error);
  if (p.code === 'REQUIRES_LIBRARIAN')
    return 'solo un bibliotecario puede escribir sus propios valores.';
  if (p.code === 'CONFLICT') return 'otro libro ya usa ese tejuelo.';
  if (p.code === 'BAD_REQUEST' || p.code === 'VALIDATION_FAILED')
    return 'revisa sus partes (puede que haya cambiado con los datos del libro).';
  return 'intenta de nuevo.';
};

/**
 * Al crearlo, solo las partes cambiadas: las demás toman su valor derivado.
 * Al cambiarlo, todas, porque las que no se mandan vuelven al derivado.
 */
export const labelParts = (
  action: 'create' | 'customize',
  values: LabelValues,
  initial: LabelValues,
): LabelValues =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([part, value]) =>
        value !== '' && (action === 'customize' || value !== initial[part as LabelPart]),
    ),
  );
