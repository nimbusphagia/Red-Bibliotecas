import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../../core/auth/session';
import type { PagedModel } from '../../../shared/models';
import type { StaffAccount, StaffForm } from './staff';

/** Más de las que tendrá una biblioteca: se piden todas de una vez. */
const MAX_STAFF = 200;

/**
 * Cuentas del personal de la institución. SpringLMS se las deja gestionar solo al bibliotecario
 * (403 a los demás), y nunca la suya propia (400).
 */
@Injectable({ providedIn: 'root' })
export class StaffService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  private readonly url = '/api/accounts';

  /** Activas e inactivas, por nombre. */
  async list(): Promise<StaffAccount[]> {
    const params = new HttpParams({
      fromObject: { role: 'STAFF', size: MAX_STAFF, sort: 'fullName' },
    });
    const page = await firstValueFrom(
      this.http.get<PagedModel<StaffAccount>>(this.url, { params }),
    );
    return page.content;
  }

  /** Queda obligada a cambiar la clave al ingresar. Un usuario repetido es un 409. */
  create(form: StaffForm): Promise<StaffAccount> {
    return firstValueFrom(this.http.post<StaffAccount>(this.url, { ...form, ...this.scope() }));
  }

  rename(id: number, fullName: string): Promise<StaffAccount> {
    return firstValueFrom(
      this.http.put<StaffAccount>(`${this.url}/${id}`, { fullName, ...this.scope() }),
    );
  }

  /** Desactivarla cierra sus sesiones abiertas. */
  setActive(id: number, active: boolean): Promise<StaffAccount> {
    return firstValueFrom(
      this.http.patch<StaffAccount>(
        `${this.url}/${id}/${active ? 'activate' : 'deactivate'}`,
        null,
      ),
    );
  }

  /** Clave temporal: cierra sus sesiones y la tiene que cambiar al ingresar. */
  resetPassword(id: number, newPassword: string): Promise<StaffAccount> {
    return firstValueFrom(
      this.http.post<StaffAccount>(`${this.url}/${id}/password-reset`, { newPassword }),
    );
  }

  /** El backend pide rol e institución también al editar; siempre son estos. */
  private scope() {
    return { role: 'STAFF', institutionId: this.session.institutionId() };
  }
}
