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

const toLabelCopy = (c: LabelCopyResponse): LabelCopy => ({
  ...toCopy(c),
  bookId: c.bookId,
  bookTitle: c.bookTitle,
  isbn: c.isbn,
  shelf: { id: c.shelfId, name: c.shelfName },
});

/** Los ejemplares de la biblioteca por estado del tejuelo. */
interface LabelSummaryResponse {
  noPattern: number;
  unlabelled: number;
  labelled: number;
  outdated: number;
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
    return toPage(page, toLabelCopy);
  }

  /** Uno de la biblioteca, como en la lista. */
  async copy(library: Library, copyId: number): Promise<LabelCopy> {
    return toLabelCopy(
      await firstValueFrom(
        this.http.get<LabelCopyResponse>(`/api/libraries/${library.id}/copies/${copyId}`),
      ),
    );
  }

  /** Cuántos de la biblioteca hay en cada estado, contados como la lista, en una sola llamada. */
  async stats(library: Library): Promise<LabelStats> {
    const s = await firstValueFrom(
      this.http.get<LabelSummaryResponse>(`/api/libraries/${library.id}/copies/label-summary`),
    );
    return { LABELLED: s.labelled, UNLABELLED: s.unlabelled, OUTDATED: s.outdated };
  }

  /** El PDF con los tejuelos que tocan, en el orden dado; no marca ninguno como puesto. */
  sheet(library: Library, copyIds: number[]): Promise<Blob> {
    return firstValueFrom(
      this.http.post(
        `/api/libraries/${library.id}/labels/sheet`,
        { copyIds },
        { responseType: 'blob' },
      ),
    );
  }

  /**
   * Los marca como etiquetados con el tejuelo que les toca; si alguno cambió desde que se
   * cargó la lista, el backend lo rechaza (409) y no marca ninguno.
   */
  async markPlaced(library: Library, copies: Pick<LabelCopy, 'id' | 'label'>[]): Promise<void> {
    await firstValueFrom(
      this.http.post(`/api/libraries/${library.id}/labels/mark-placed`, {
        labels: copies.map((c) => ({ copyId: c.id, text: c.label.text })),
      }),
    );
  }
}
