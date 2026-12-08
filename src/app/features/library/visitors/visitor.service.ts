import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../../core/auth/session';
import type { Library } from '../working-library';
import {
  pageParams,
  toPage,
  type Option,
  type Page,
  type PagedModel,
} from '../../../shared/models';
import {
  type LoanAllowance,
  type Reputation,
  type Visitor,
  type VisitorDetail,
  type VisitorFilters,
  type VisitorForm,
  type VisitorRole,
  type VisitorStats,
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
  /** Solo en la lista y si se pidió con una biblioteca; si no, `null` (o no viene, en el detalle). */
  loanedCopies?: number | null;
}

/** Sin biblioteca, las incidencias de toda la institución. */
interface HistoryResponse {
  library: { id: number; name: string } | null;
  resolved: number;
  late: number;
  damaged: number;
  lost: number;
}

/** Los ejemplares sin devolver en una biblioteca; `blocking`, los que cuentan para el bloqueo. */
interface OpenLoansResponse {
  open: number;
  blocking: number;
}

interface DetailResponse extends VisitorResponse {
  role: RoleResponse & { maxActiveLoans: number; overdueBlockThreshold: number };
  reputationBreakdown: HistoryResponse[];
  openLoans: OpenLoansResponse[];
}

interface SummaryResponse {
  total: number;
  reputation: Partial<Record<Reputation, number>>;
}

export interface VisitorListParams extends VisitorFilters {
  search: string;
  /** Con ella, cada uno trae los ejemplares que se le han prestado allí. */
  loansLibrary?: Library;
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
  ...(typeof v.loanedCopies === 'number' && { loanedCopies: v.loanedCopies }),
});

const toAllowance = (v: DetailResponse): LoanAllowance => {
  const max = v.role.maxActiveLoans;
  const blockAt = v.role.overdueBlockThreshold;
  const open = v.openLoans.reduce((sum, l) => sum + l.open, 0);
  const blocking = v.openLoans.reduce((sum, l) => sum + l.blocking, 0);
  const left = blocking >= blockAt ? 0 : Math.max(0, max - open);
  return { max, open, blocking, blockAt, left };
};

/** Visitantes de la institución de la cuenta, comunes a todas sus bibliotecas. */
@Injectable({ providedIn: 'root' })
export class VisitorService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);

  async list(p: VisitorListParams): Promise<Page<Visitor>> {
    let params = new HttpParams({ fromObject: pageParams(p) })
      // Solo los activos: los inactivos no se listan.
      .set('active', true)
      // El id desempata los nombres repetidos, para que no salten de página.
      .append('sort', 'name,asc')
      .append('sort', 'id,asc');
    if (p.search) params = params.set('search', p.search);
    if (p.role) params = params.set('roleId', p.role.id);
    if (p.grade) params = params.set('gradeId', p.grade.id);
    for (const r of p.reputation ?? []) params = params.append('reputation', r);
    if (p.loansLibrary) params = params.set('loansLibraryId', p.loansLibrary.id);

    const page = await firstValueFrom(
      this.http.get<PagedModel<VisitorResponse>>(this.url('visitors'), { params }),
    );
    return toPage(page, toVisitor);
  }

  /** De los activos, sin más filtros. */
  async stats(): Promise<VisitorStats> {
    const s = await firstValueFrom(
      this.http.get<SummaryResponse>(this.url('visitors/summary'), {
        params: { active: true },
      }),
    );
    return {
      total: s.total,
      reliable: s.reputation.RELIABLE ?? 0,
      atRisk: s.reputation.AT_RISK ?? 0,
    };
  }

  async detail(id: number): Promise<VisitorDetail> {
    const v = await firstValueFrom(this.http.get<DetailResponse>(this.url(`visitors/${id}`)));
    const history = new Map(
      v.reputationBreakdown.flatMap(({ library, resolved, late, damaged, lost }) =>
        library ? [[library.id, { resolved, late, damaged, lost }] as const] : [],
      ),
    );
    return { ...toVisitor(v), history, allowance: toAllowance(v) };
  }

  async create(form: VisitorForm): Promise<void> {
    await firstValueFrom(this.http.post(this.url('visitors'), form));
  }

  async edit(id: number, form: VisitorForm): Promise<void> {
    await firstValueFrom(this.http.put(this.url(`visitors/${id}`), form));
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
    return `/api/institutions/${this.session.institutionId()}/${path}`;
  }
}
