import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { pageParams, toPage, type Page, type PagedModel } from '../../../shared/models';
import type { Library } from '../working-library';
import type { Loan, LoanOutcome, LoanProgress, LoanStats, LoanStatus, NewLoan } from './loan';

export interface LoanListParams {
  library: Library;
  visitorId?: number;
  /** Nombre del visitante. */
  search?: string;
  /** Con cualquiera de estos estados; sin ninguno, todos. */
  status?: LoanStatus[];
  limit: number;
  offset: number;
}

/** Préstamos de una biblioteca, del más reciente al más antiguo. */
@Injectable({ providedIn: 'root' })
export class LoanService {
  private readonly http = inject(HttpClient);

  async list(p: LoanListParams): Promise<Page<Loan>> {
    let params = new HttpParams({ fromObject: pageParams(p) })
      .append('sort', 'createdAt,desc')
      .append('sort', 'id,desc');
    if (p.visitorId !== undefined) params = params.set('visitorId', p.visitorId);
    if (p.search) params = params.set('visitorName', p.search);
    for (const status of p.status ?? []) params = params.append('status', status);

    const page = await firstValueFrom(
      this.http.get<PagedModel<Loan>>(this.url(p.library), { params }),
    );
    return toPage(page);
  }

  /**
   * El préstamo abierto con el ejemplar y su línea, buscado entre los abiertos (cada uno trae
   * sus líneas); `undefined` si no está en ninguno.
   */
  async findOpenLine(
    copyId: number,
    library: Library,
  ): Promise<{ loanId: number; lineId: number } | undefined> {
    const limit = 50;
    for (let offset = 0; ; offset += limit) {
      const page = await this.list({ library, status: ['OPEN', 'OVERDUE'], limit, offset });
      for (const loan of page.items) {
        const line = loan.lines.find((l) => l.copyId === copyId && !l.resolvedAt);
        if (line) return { loanId: loan.id, lineId: line.id };
      }
      if (offset + limit >= page.total) return undefined;
    }
  }

  /** Cuántos hay con esos criterios, sin traerlos. */
  async count(p: Omit<LoanListParams, 'limit' | 'offset'>): Promise<number> {
    return (await this.list({ ...p, limit: 1, offset: 0 })).total;
  }

  /** Cifras de toda la biblioteca. */
  stats(library: Library): Promise<LoanStats> {
    return firstValueFrom(this.http.get<LoanStats>(`${this.url(library)}/summary`));
  }

  /** Registra uno; da su id. */
  async create(loan: NewLoan, library: Library): Promise<number> {
    const created = await firstValueFrom(this.http.post<{ id: number }>(this.url(library), loan));
    return created.id;
  }

  /** Cómo está ahora un préstamo. */
  progress(loanId: number, library: Library): Promise<LoanProgress> {
    return firstValueFrom(this.http.get<LoanProgress>(`${this.url(library)}/${loanId}`));
  }

  /** Cierra un ejemplar del préstamo (devuelto, perdido...); da el préstamo como queda. */
  resolveLine(
    loanId: number,
    lineId: number,
    outcome: LoanOutcome,
    library: Library,
  ): Promise<LoanProgress> {
    return firstValueFrom(
      this.http.post<LoanProgress>(`${this.url(library)}/${loanId}/resolutions`, {
        lines: [{ lineId, outcome }],
      }),
    );
  }

  private url(library: Library): string {
    return `/api/libraries/${library.id}/loans`;
  }
}
