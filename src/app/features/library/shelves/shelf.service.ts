import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { fold } from '../../../shared/utils/matching';
import { pageParams, toPage, type Page, type PagedModel } from '../../../shared/models';
import { toCopy, type CopyResponse } from '../copies/copy';
import type { Library } from '../working-library';
import type { Shelf, ShelfCopy, ShelfForm, ShelfStats } from './shelf';

interface ShelfResponse {
  id: number;
  libraryId: number;
  name: string;
  description: string | null;
  defaultShelf: boolean;
  /** Contados como en el catálogo de libros; `available` no se usa. */
  copies: { total: number; damaged: number; outdatedLabels: number };
}

interface ShelfCopyResponse extends CopyResponse {
  bookId: number;
  bookTitle: string | null;
  isbn: string | null;
}

export interface ShelfListParams {
  library: Library;
  search: string;
  limit: number;
  offset: number;
}

export interface ShelfCopyParams extends ShelfListParams {
  shelfId: number;
}

const toShelf = (s: ShelfResponse): Shelf => ({
  id: s.id,
  libraryId: s.libraryId,
  name: s.name,
  description: s.description,
  default: s.defaultShelf,
  copies: s.copies.total,
  damagedCopies: s.copies.damaged,
  outdatedLabels: s.copies.outdatedLabels,
});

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

  /** Todos los de la biblioteca, el general primero. */
  async all(library: Library): Promise<Shelf[]> {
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

  /**
   * Los que siguen en el inventario (disponibles o prestados), en el orden en que
   * están puestos: por tejuelo y número, y los que no tienen al final, por título.
   * `search` busca en el título o el tejuelo puesto, sin mayúsculas ni tildes.
   */
  async copies({
    shelfId,
    library,
    search,
    limit,
    offset,
  }: ShelfCopyParams): Promise<Page<ShelfCopy>> {
    let params = new HttpParams({ fromObject: pageParams({ limit, offset }) });
    if (search) params = params.set('q', search);
    const page = await firstValueFrom(
      this.http.get<PagedModel<ShelfCopyResponse>>(`${this.url(library)}/${shelfId}/copies`, {
        params,
      }),
    );
    return toPage(page, (c) => ({
      ...toCopy(c),
      bookId: c.bookId,
      bookTitle: c.bookTitle,
      isbn: c.isbn,
    }));
  }

  /**
   * Pasa los ejemplares al estante, hasta `MAX_MOVED` a la vez. Solo se pueden mover los
   * disponibles: si alguno ya no lo está (p. ej. se prestó), falla con 400 y no mueve ninguno.
   */
  async move(copyIds: number[], shelfId: number, library: Library): Promise<void> {
    await firstValueFrom(
      this.http.post(`/api/libraries/${library.id}/copies/move`, { shelfId, copyIds }),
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
