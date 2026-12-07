import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Library } from '../working-library';

/**
 * Lo que se hizo en un día (`YYYY-MM-DD`, el de la biblioteca): préstamos registrados, ejemplares
 * devueltos (con cualquier resultado) y entradas y salidas de inventario hechas a mano.
 */
export interface ActivityDay {
  date: string;
  loans: number;
  returns: number;
  entries: number;
  exits: number;
}

/** Actividad de una biblioteca por día, para el calendario del inicio. */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly http = inject(HttpClient);

  /** Solo los días con actividad, en orden; `from` y `to` incluidos, a lo más 53 semanas. */
  byDay(library: Library, from: string, to: string): Promise<ActivityDay[]> {
    const params = new HttpParams({ fromObject: { from, to } });
    return firstValueFrom(
      this.http.get<ActivityDay[]>(`/api/libraries/${library.id}/activity`, { params }),
    );
  }
}
