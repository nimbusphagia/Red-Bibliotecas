import type { Option } from '../../../shared/models';
import type { Status } from '../../../shared/ui/status-badge';

/** Cómo devuelve los libros un visitante, según SpringLMS. */
export type Reputation = 'NEW' | 'RELIABLE' | 'REGULAR' | 'AT_RISK';

/** Cómo se muestra cada reputación. */
export const REPUTATIONS: Record<Reputation, Status> = {
  NEW: { label: 'Nuevo' },
  RELIABLE: { label: 'Confiable', border: 'border-reliable/50', dot: 'bg-reliable' },
  REGULAR: { label: 'Regular', border: 'border-outdated/50', dot: 'bg-outdated' },
  AT_RISK: { label: 'En riesgo', border: 'border-damaged/50', dot: 'bg-damaged' },
};

export interface VisitorRole extends Option {
  /** Si sus visitantes tienen grado (los estudiantes). */
  requiresGrade: boolean;
}

export interface Visitor {
  id: number;
  name: string;
  role: Option;
  grade: Option | null;
  active: boolean;
  reputation: Reputation;
}

export interface VisitorForm {
  name: string;
  roleId: number;
  gradeId: number | null;
}

export interface VisitorFilters {
  role?: Option;
  grade?: Option;
  status?: Option;
}

const ACTIVE: Option = { id: 1, label: 'Activos' };
const INACTIVE: Option = { id: 0, label: 'Inactivos' };
export const STATUSES = { active: ACTIVE, inactive: INACTIVE };
