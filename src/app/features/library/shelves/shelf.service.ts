import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Page } from '../../../shared/models';
import type { Library } from '../working-library';
import type { Shelf, ShelfForm, ShelfStats } from './shelf';

interface ShelfResponse {
  id: number;
  libraryId: number;
  name: string;
  description: string | null;
  defaultShelf: boolean;
}

export interface ShelfListParams {
  library: Library;
  search: string;
  limit: number;
  offset: number;
}

const toShelf = (s: ShelfResponse): Shelf => ({
  id: s.id,
  name: s.name,
  description: s.description,
  default: s.defaultShelf,
});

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

  /** Con un nombre que ya tiene otro de la biblioteca, falla con 409. */
  async create(form: ShelfForm, library: Library): Promise<Shelf> {
    return toShelf(await firstValueFrom(this.http.post<ShelfResponse>(this.url(library), form)));
  }
}
