import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { pageParams, toPage, type Page, type PagedModel } from '../../../shared/models';
import { toCopy, type CopyResponse } from '../copies/copy';
import type { Library } from '../working-library';
import type { LabelCopy, LabelFilters, LabelStats } from './label';

interface LabelCopyResponse extends CopyResponse {
  bookId: number;
  bookTitle: string | null;
  isbn: string | null;
  shelfId: number;
  shelfName: string;
}

export interface LabelCopyParams extends LabelFilters {
  library: Library;
  search: string;
  /** Solo los que se pueden prestar (sin los prestados); sin él, todos los del inventario. */
  available?: boolean;
  limit: number;
  offset: number;
}

/** Ejemplares de la biblioteca según su tejuelo. */
@Injectable({ providedIn: 'root' })
export class LabelService {
  private readonly http = inject(HttpClient);

  /**
   * Los que siguen en el inventario, por título y número. `search` busca en el título o el
   * tejuelo puesto, sin mayúsculas ni tildes.
   */
  async copies({
    library,
    search,
    state,
    shelf,
    available,
    limit,
    offset,
  }: LabelCopyParams): Promise<Page<LabelCopy>> {
    let params = new HttpParams({ fromObject: pageParams({ limit, offset }) })
      .append('sort', 'book.title,asc')
      .append('sort', 'iteration,asc');
    if (search) params = params.set('q', search);
    if (state) params = params.set('labelState', state);
    if (shelf) params = params.set('shelfId', shelf.id);
    if (available) params = params.set('status', 'AVAILABLE');
    const page = await firstValueFrom(
      this.http.get<PagedModel<LabelCopyResponse>>(`/api/libraries/${library.id}/copies`, {
        params,
      }),
    );
    return toPage(page, (c) => ({
      ...toCopy(c),
      bookId: c.bookId,
      bookTitle: c.bookTitle,
      isbn: c.isbn,
      shelf: { id: c.shelfId, name: c.shelfName },
    }));
  }

  /**
   * Cuántos de la biblioteca hay en cada estado, contados como la lista. SpringLMS no da un
   * resumen, así que pide una página de uno por estado y se queda con el total.
   */
  async stats(library: Library): Promise<LabelStats> {
    const count = async (state: keyof LabelStats) =>
      (await this.copies({ library, search: '', state, limit: 1, offset: 0 })).total;
    const [LABELLED, UNLABELLED, OUTDATED] = await Promise.all([
      count('LABELLED'),
      count('UNLABELLED'),
      count('OUTDATED'),
    ]);
    return { LABELLED, UNLABELLED, OUTDATED };
  }
}
