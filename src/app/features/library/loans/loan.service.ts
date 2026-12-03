import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Page, PagedModel } from '../../../shared/models';
import type { Library } from '../working-library';
import type { Loan, LoanListItem, LoanOutcome, LoanStatus } from './loan';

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
    // TODO: rol de prueba (se alterna por préstamo) hasta que SpringLMS dé `loanedByRole`.
    const items = page.content.map((l) => ({
      ...l,
      loanedByRole: l.loanedByRole ?? (l.id % 2 ? 'LIBRARIAN' : 'STAFF'),
    }));
    return { items, total: page.page.totalElements };
  }

  /** Cuántos préstamos hay de cada estado: SpringLMS solo da el total de cada lista. */
  async stats(library: Library): Promise<Record<LoanStatus, number>> {
    const count = async (status: LoanStatus) =>
      (await this.list({ library, status, limit: 1, offset: 0 })).total;
    const [OPEN, OVERDUE, CLOSED] = await Promise.all([
      count('OPEN'),
      count('OVERDUE'),
      count('CLOSED'),
    ]);
    return { OPEN, OVERDUE, CLOSED };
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

  /** Cierra un ejemplar del préstamo (devuelto, perdido...); da el préstamo como queda. */
  resolveLine(
    loanId: number,
    lineId: number,
    outcome: LoanOutcome,
    library: Library,
  ): Promise<Loan> {
    return firstValueFrom(
      this.http.post<Loan>(`${this.url(library)}/${loanId}/resolutions`, {
        lines: [{ lineId, outcome }],
      }),
    );
  }

  private url(library: Library): string {
    return `/api/libraries/${library.id}/loans`;
  }
}
