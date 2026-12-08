import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Library } from '../working-library';

/** Daño o reparación de un ejemplar, con el motivo. */
export type CopyCondition = 'damage' | 'repair';

/** Lo que cambia el estado de un ejemplar. Solo bibliotecarios, y con él en la biblioteca. */
@Injectable({ providedIn: 'root' })
export class CopyService {
  private readonly http = inject(HttpClient);

  /** Lo reporta dañado o lo da por reparado; si ya lo estaba (o no), el backend da 409. */
  async setCondition(
    library: Library,
    copyId: number,
    condition: CopyCondition,
    reason: string,
  ): Promise<void> {
    await firstValueFrom(
      this.http.post(`/api/libraries/${library.id}/copies/${copyId}/${condition}`, { reason }),
    );
  }
}
