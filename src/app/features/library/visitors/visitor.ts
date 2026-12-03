import type { Option } from '../../../shared/models';

/** Cómo devuelve los libros un visitante, según SpringLMS. */
export type Reputation = 'NEW' | 'RELIABLE' | 'REGULAR' | 'AT_RISK';

/** Cómo se muestra cada reputación. */
export const REPUTATIONS: Record<Reputation, { label: string; border?: string; dot?: string }> = {
  NEW: { label: 'Nuevo' },
  RELIABLE: { label: 'Confiable' },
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

export type LoanStatus = 'OPEN' | 'OVERDUE' | 'CLOSED';
export type LoanOutcome = 'RETURNED' | 'RETURNED_DAMAGED' | 'LOST' | 'DISCARDED';

export interface LoanLine {
  id: number;
  bookId: number;
  bookTitle: string | null;
  /** `null` si aún no se devuelve; las fechas, en ISO. */
  resolvedAt: string | null;
  outcome: LoanOutcome | null;
  daysLate: number | null;
}

/** Un préstamo, de uno o más ejemplares. */
export interface Loan {
  id: number;
  createdAt: string;
  expiresBy: string;
  status: LoanStatus;
  lines: LoanLine[];
}
