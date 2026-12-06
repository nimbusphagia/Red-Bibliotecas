import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { pageParams, toPage, type Page, type PagedModel } from '../../../shared/models';
import type { Library } from '../working-library';
import type { ExitReason, Movement, MovementDetail, MovementStats, MovementType } from './movement';

export interface MovementListParams {
  library: Library;
  /** Sin él, entradas y salidas. */
  type?: MovementType;
  limit: number;
  offset: number;
}

/** Movimientos de inventario de una biblioteca, del más reciente al más antiguo. */
@Injectable({ providedIn: 'root' })
export class MovementService {
  private readonly http = inject(HttpClient);

  async list(p: MovementListParams): Promise<Page<Movement>> {
    let params = new HttpParams({ fromObject: pageParams(p) })
      .append('sort', 'createdAt,desc')
      .append('sort', 'id,desc');
    if (p.type) params = params.set('type', p.type);

    const page = await firstValueFrom(
      this.http.get<PagedModel<Movement>>(this.url(p.library), { params }),
    );
    return toPage(page);
  }

  /** Con sus ejemplares, por libro y número. */
  detail(movementId: number, library: Library): Promise<MovementDetail> {
    return firstValueFrom(this.http.get<MovementDetail>(`${this.url(library)}/${movementId}`));
  }

  /** Cifras de la biblioteca, de todos sus movimientos. */
  stats(library: Library): Promise<MovementStats> {
    return firstValueFrom(this.http.get<MovementStats>(`${this.url(library)}/summary`));
  }

  /**
   * Saca los ejemplares del inventario, hasta `MAX_EXITED` a la vez, y da el id del movimiento.
   * Solo los disponibles: si alguno ya no lo está (p. ej. se prestó), falla con 400 y no saca
   * ninguno. SpringLMS solo se lo permite al bibliotecario (403).
   */
  async registerExit(
    copyIds: number[],
    reason: ExitReason,
    notes: string,
    library: Library,
  ): Promise<number> {
    const { movementId } = await firstValueFrom(
      this.http.post<{ movementId: number }>(`/api/libraries/${library.id}/stock-exits`, {
        reason,
        notes,
        copyIds,
      }),
    );
    return movementId;
  }

  private url(library: Library): string {
    return `/api/libraries/${library.id}/stock-movements`;
  }
}
