import { effect, Injectable, signal } from '@angular/core';
import type { BookForm, LabelPart, LabelPartOption, LabelPattern } from '../books/book';
import type { LabelValues } from '../books/label-pattern';

/** Un libro registrado para la entrada, con sus ejemplares y su tejuelo. */
export interface EntryBook {
  key: number;
  book: BookForm;
  copies: number;
  shelfId: number;
  shelfName: string;
  label: LabelValues;
}

/** Clave en sessionStorage: la entrada en curso dura mientras siga abierta la pestaña. */
const STORAGE_KEY = 'entry-draft';

const load = (): EntryBook[] => {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as EntryBook[]) : [];
  } catch {
    return [];
  }
};

/**
 * La entrada que se está armando: los libros registrados en `inventario/entrada/nuevo`, que se
 * ven en `inventario/entrada` hasta registrarla o limpiarla. Se guarda en sessionStorage para
 * que aguante una recarga.
 *
 * Temporal: solo en el navegador, sin SpringLMS.
 */
@Injectable({ providedIn: 'root' })
export class EntryDraft {
  readonly books = signal<EntryBook[]>(load());
  /** El que se ve al lado de la lista: el último registrado, de entrada. */
  readonly selected = signal<number | undefined>(this.books().at(-1)?.key);

  constructor() {
    effect(() => {
      const books = this.books();
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(books));
      } catch {
        // Sin sessionStorage, solo dura mientras no se recargue.
      }
    });
  }

  add(entry: Omit<EntryBook, 'key'>) {
    const key = Math.max(0, ...this.books().map((b) => b.key)) + 1;
    this.books.update((books) => [...books, { ...entry, key }]);
    this.selected.set(key);
  }

  remove(key: number) {
    const books = this.books();
    const index = books.findIndex((b) => b.key === key);
    const rest = books.filter((b) => b.key !== key);
    this.books.set(rest);
    // Si era el elegido, pasa al que quedó en su lugar (o al anterior, si era el último).
    if (this.selected() === key) this.selected.set(rest[Math.min(index, rest.length - 1)]?.key);
  }

  clear() {
    this.books.set([]);
    this.selected.set(undefined);
  }
}

/** Las primeras letras, sin tildes, en mayúscula. */
const letters = (text: string, n: number) =>
  text
    .normalize('NFD')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, n)
    .toUpperCase();

const LABEL_ORDER: LabelPart[] = [
  'CATEGORY',
  'SUBCATEGORY',
  'DEWEY',
  'AUTHOR_LETTERS',
  'AUTHOR_MALAGA',
  'TITLE',
];

/** El tejuelo con esas partes, en orden y separadas por ` / `, como lo da SpringLMS. */
export const labelText = (values: LabelValues) =>
  LABEL_ORDER.map((part) => values[part]?.trim())
    .filter(Boolean)
    .join(' / ');

/**
 * Temporal, sin SpringLMS (el patrón real sale de un libro guardado): el que sugeriría con los
 * datos escritos del libro.
 */
export function suggestedPattern(book: BookForm): LabelPattern {
  const writer = book.writers[0]?.label ?? '';
  const surname = writer.trim().split(/\s+/).at(-1) ?? '';
  const derived: Partial<Record<LabelPart, string[]>> = {
    CATEGORY: book.category ? [letters(book.category.label, 3)] : [],
    SUBCATEGORY: book.subcategory ? [letters(book.subcategory.label, 3)] : [],
    DEWEY: book.deweyNumber ? [book.deweyNumber] : [],
    AUTHOR_LETTERS: surname ? [letters(surname, 3), letters(surname, 4)] : [],
    AUTHOR_MALAGA: [],
    TITLE: book.title.trim() ? [letters(book.title, 1).toLowerCase()] : [],
  };
  const parts: LabelPartOption[] = LABEL_ORDER.map((part) => ({
    part,
    required: part === 'CATEGORY' || part === 'AUTHOR_LETTERS',
    editable: part === 'AUTHOR_MALAGA',
    value: derived[part]?.[0] ?? null,
    derived: derived[part] ?? [],
    suggestions: [],
  }));
  return { existing: false, parts, text: '' };
}
