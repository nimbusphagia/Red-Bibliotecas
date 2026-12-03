import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Page, PagedModel } from '../../../shared/models';
import type { Library } from '../working-library';
import type { Loan, LoanListItem, LoanStatus } from './loan';

export interface LoanListParams {
  library: Library;
  visitorId?: number;
  /** Nombre del visitante. */
  search?: string;
  status?: LoanStatus;
  limit: number;
  offset: number;
}

/** Préstamos de una biblioteca, del más reciente al más antiguo. */
@Injectable({ providedIn: 'root' })
export class LoanService {
  private readonly http = inject(HttpClient);

  async list(p: LoanListParams): Promise<Page<LoanListItem>> {
    let params = new HttpParams()
      .set('page', Math.floor(p.offset / p.limit))
      .set('size', p.limit)
      .append('sort', 'createdAt,desc')
      .append('sort', 'id,desc');
    if (p.visitorId !== undefined) params = params.set('visitorId', p.visitorId);
    if (p.search) params = params.set('visitorName', p.search);
    if (p.status) params = params.set('status', p.status);

    const page = await firstValueFrom(
      this.http.get<PagedModel<LoanListItem>>(this.url(p.library), { params }),
    );
    return { items: page.content, total: page.page.totalElements };
  }

  /** Como `list`, con los libros de cada préstamo: SpringLMS solo los da de uno en uno. */
  async listWithBooks(p: LoanListParams): Promise<Page<Loan>> {
    const page = await this.list(p);
    const items = await Promise.all(page.items.map((l) => this.detail(l.id, p.library)));
    return { items, total: page.total };
  }

  /** Un préstamo con sus ejemplares. */
  detail(loanId: number, library: Library): Promise<Loan> {
    return firstValueFrom(this.http.get<Loan>(`${this.url(library)}/${loanId}`));
  }

  /** Devuelve un ejemplar, en buen estado; da el préstamo como queda. */
  returnLine(loanId: number, lineId: number, library: Library): Promise<Loan> {
    return firstValueFrom(
      this.http.post<Loan>(`${this.url(library)}/${loanId}/resolutions`, {
        lines: [{ lineId, outcome: 'RETURNED' }],
      }),
    );
  }

  private url(library: Library): string {
    return `/api/libraries/${library.id}/loans`;
  }
}
