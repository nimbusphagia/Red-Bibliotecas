import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../../core/auth/session';
import type { Option, Page, PagedModel } from '../../../shared/models';
import type { Library } from '../working-library';
import {
  STATUSES,
  type Loan,
  type Reputation,
  type Visitor,
  type VisitorFilters,
  type VisitorForm,
  type VisitorRole,
} from './visitor';

interface RoleResponse {
  id: number;
  name: string;
  requiresGrade: boolean;
}

interface GradeResponse {
  id: number;
  level: 'PRIMARY' | 'SECONDARY';
  grade: number;
}

interface VisitorResponse {
  id: number;
  name: string;
  role: RoleResponse;
  grade: GradeResponse | null;
  active: boolean;
  reputation: Reputation;
}

export interface VisitorListParams extends VisitorFilters {
  search: string;
  limit: number;
  offset: number;
}

const LEVELS = { PRIMARY: 'primaria', SECONDARY: 'secundaria' };

/** Los roles que SpringLMS crea de entrada, en inglés; los demás los nombra cada institución. */
const ROLE_NAMES: Partial<Record<string, string>> = {
  Student: 'Estudiante',
  Teacher: 'Docente',
};

const toRole = (r: RoleResponse): VisitorRole => ({
  id: r.id,
  label: ROLE_NAMES[r.name] ?? r.name,
  requiresGrade: r.requiresGrade,
});

const toGrade = (g: GradeResponse): Option => ({
  id: g.id,
  label: `${g.grade}.º de ${LEVELS[g.level]}`,
});

const toVisitor = (v: VisitorResponse): Visitor => ({
  id: v.id,
  name: v.name,
  role: toRole(v.role),
  grade: v.grade && toGrade(v.grade),
  active: v.active,
  reputation: v.reputation,
});

/** Visitantes de la institución de la cuenta, comunes a todas sus bibliotecas. */
@Injectable({ providedIn: 'root' })
export class VisitorService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);

  async list(p: VisitorListParams): Promise<Page<Visitor>> {
    let params = new HttpParams()
      .set('page', Math.floor(p.offset / p.limit))
      .set('size', p.limit)
      // El id desempata los nombres repetidos, para que no salten de página.
      .append('sort', 'name,asc')
      .append('sort', 'id,asc');
    if (p.search) params = params.set('search', p.search);
    if (p.role) params = params.set('roleId', p.role.id);
    if (p.grade) params = params.set('gradeId', p.grade.id);
    if (p.status) params = params.set('active', p.status.id === STATUSES.active.id);

    const page = await firstValueFrom(
      this.http.get<PagedModel<VisitorResponse>>(this.url('visitors'), { params }),
    );
    return { items: page.content.map(toVisitor), total: page.page.totalElements };
  }

  async detail(id: number): Promise<Visitor> {
    return toVisitor(
      await firstValueFrom(this.http.get<VisitorResponse>(this.url(`visitors/${id}`))),
    );
  }

  /** Préstamos del visitante en la biblioteca, del más reciente al más antiguo. */
  async loans(p: {
    visitorId: number;
    library: Library;
    limit: number;
    offset: number;
  }): Promise<Page<Loan>> {
    const url = `/api/libraries/${p.library.id}/loans`;
    const page = await firstValueFrom(
      this.http.get<PagedModel<{ id: number }>>(url, {
        params: {
          visitorId: p.visitorId,
          page: Math.floor(p.offset / p.limit),
          size: p.limit,
          sort: ['createdAt,desc', 'id,desc'],
        },
      }),
    );
    // La lista de SpringLMS no trae los libros: se piden préstamo a préstamo.
    const items = await Promise.all(
      page.content.map((loan) => firstValueFrom(this.http.get<Loan>(`${url}/${loan.id}`))),
    );
    return { items, total: page.page.totalElements };
  }

  async create(form: VisitorForm): Promise<void> {
    await firstValueFrom(this.http.post(this.url('visitors'), form));
  }

  async roles(): Promise<VisitorRole[]> {
    const roles = await firstValueFrom(this.http.get<RoleResponse[]>(this.url('visitor-roles')));
    return roles.map(toRole);
  }

  async grades(): Promise<Option[]> {
    const grades = await firstValueFrom(this.http.get<GradeResponse[]>(this.url('school-grades')));
    return grades.map(toGrade);
  }

  private url(path: string): string {
    const institutionId = this.session.account()?.institutionId;
    if (institutionId == null) throw new Error('La cuenta no pertenece a una institución');
    return `/api/institutions/${institutionId}/${path}`;
  }
}
