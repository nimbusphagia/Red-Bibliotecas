import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Page, PagedModel } from '../../../shared/models';
import type { CopyStatus } from '../books/book';
import type { Library } from '../working-library';
import type { Shelf, ShelfCopy, ShelfForm, ShelfStats } from './shelf';

interface ShelfResponse {
  id: number;
  libraryId: number;
  name: string;
  description: string | null;
  defaultShelf: boolean;
  /** Temporal: SpringLMS aún no los cuenta; sin ellos se usa `mockCopies`. */
  copies?: { total: number; damaged: number; outdatedLabels: number };
}

/** Temporal: cifras inventadas pero estables por estante, hasta que las dé SpringLMS. */
const mockCopies = (id: number) => {
  const total = (id * 37) % 120;
  return { total, damaged: (id * 7) % 4 ? 0 : id % 5, outdatedLabels: id % 3 ? 0 : id % 9 };
};

interface CopyResponse {
  id: number;
  bookId: number;
  bookTitle: string | null;
  copyNumber: number;
  status: CopyStatus;
  label: { text: string | null; placedText: string | null };
}

/** Los que siguen en el inventario, como en la página de un libro. */
const HELD: CopyStatus[] = ['AVAILABLE', 'ON_LOAN'];
const ALL_LIMIT = 200;

export interface ShelfListParams {
  library: Library;
  search: string;
  limit: number;
  offset: number;
}

const toShelf = (s: ShelfResponse): Shelf => {
  const copies = s.copies ?? mockCopies(s.id);
  return {
    id: s.id,
    libraryId: s.libraryId,
    name: s.name,
    description: s.description,
    default: s.defaultShelf,
    copies: copies.total,
    damagedCopies: copies.damaged,
    outdatedLabels: copies.outdatedLabels,
  };
};

/** Para buscar sin mayúsculas ni tildes. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Estantes de una biblioteca. SpringLMS los da todos de una vez (el general
 * primero y los demás por nombre), así que la búsqueda y las páginas son de aquí.
 */
@Injectable({ providedIn: 'root' })
export class ShelfService {
  private readonly http = inject(HttpClient);

  private url(library: Library) {
    return `/api/libraries/${library.id}/shelves`;
  }

  private async all(library: Library): Promise<Shelf[]> {
    const shelves = await firstValueFrom(this.http.get<ShelfResponse[]>(this.url(library)));
    return shelves.map(toShelf);
  }

  /** Por nombre o descripción. */
  async list({ library, search, limit, offset }: ShelfListParams): Promise<Page<Shelf>> {
    const query = fold(search.trim());
    const shelves = (await this.all(library)).filter(
      (s) => !query || fold(`${s.name} ${s.description ?? ''}`).includes(query),
    );
    return { items: shelves.slice(offset, offset + limit), total: shelves.length };
  }

  async stats(library: Library): Promise<ShelfStats> {
    return { total: (await this.all(library)).length };
  }

  /** Ejemplares del estante, por título y número. */
  async copies(shelfId: number, library: Library): Promise<ShelfCopy[]> {
    const params = new HttpParams({ fromObject: { shelfId, size: ALL_LIMIT } });
    const page = await firstValueFrom(
      this.http.get<PagedModel<CopyResponse>>(`/api/libraries/${library.id}/copies`, { params }),
    );
    return page.content
      .filter((c) => HELD.includes(c.status))
      .map((c) => ({
        id: c.id,
        bookId: c.bookId,
        bookTitle: c.bookTitle,
        copyNumber: c.copyNumber,
        label: c.label.placedText ?? c.label.text,
      }))
      .sort(
        (a, b) =>
          (a.bookTitle ?? '').localeCompare(b.bookTitle ?? '') || a.copyNumber - b.copyNumber,
      );
  }

  /** Con un nombre que ya tiene otro de la biblioteca, falla con 409. */
  async create(form: ShelfForm, library: Library): Promise<Shelf> {
    return toShelf(await firstValueFrom(this.http.post<ShelfResponse>(this.url(library), form)));
  }

  /** Con un nombre que ya tiene otro de la biblioteca, falla con 409. */
  async edit(shelfId: number, form: ShelfForm, library: Library): Promise<Shelf> {
    return toShelf(
      await firstValueFrom(this.http.put<ShelfResponse>(`${this.url(library)}/${shelfId}`, form)),
    );
  }
}
