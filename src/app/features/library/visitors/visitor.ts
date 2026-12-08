import type { Option } from '../../../shared/models';
import type { Status } from '../../../shared/ui/status-badge';

/** Cómo devuelve los libros un visitante, según SpringLMS. */
export type Reputation = 'NEW' | 'RELIABLE' | 'REGULAR' | 'AT_RISK';

/** Cómo se muestra cada reputación. */
export const REPUTATIONS: Record<Reputation, Status> = {
  NEW: { label: 'Nuevo' },
  RELIABLE: { label: 'Confiable', border: 'border-reliable/50', dot: 'bg-reliable' },
  REGULAR: { label: 'Regular', border: 'border-primary/50', dot: 'bg-primary' },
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
  /** Los ejemplares que se le han prestado en la biblioteca de la lista; sin pedirla, no viene. */
  loanedCopies?: number;
}

/**
 * Lo que concluyó en una biblioteca en los últimos 12 meses, los que cuentan para la reputación.
 * Son ejemplares, no préstamos. Tarde, pasados los días de gracia de su rol (o perdido y luego
 * recuperado); con daños, también los descartados; perdidos, los no recuperados.
 */
export interface VisitorHistory {
  resolved: number;
  late: number;
  damaged: number;
  lost: number;
}

/**
 * Cuántos ejemplares más puede llevarse, como lo cuenta SpringLMS al registrar un préstamo:
 * los sin devolver de todas las bibliotecas de la institución contra el máximo de su rol. Si
 * tiene demasiados atrasados (pasados los días de gracia), ninguno hasta que los devuelva.
 */
export interface LoanAllowance {
  max: number;
  /** Los que tiene sin devolver. */
  open: number;
  /** Los atrasados que lo bloquean y cuántos bastan para bloquearlo. */
  blocking: number;
  blockAt: number;
  left: number;
}

/** Un visitante con lo que concluyó en cada biblioteca, por id, y lo que puede llevarse. */
export interface VisitorDetail extends Visitor {
  history: ReadonlyMap<number, VisitorHistory>;
  allowance: LoanAllowance;
}

/** Cifras de los visitantes activos de la institución. */
export interface VisitorStats {
  total: number;
  reliable: number;
  atRisk: number;
}

export interface VisitorForm {
  name: string;
  roleId: number;
  gradeId: number | null;
}

export interface VisitorFilters {
  role?: Option;
  grade?: Option;
  /** Cualquiera de ellas; sin ninguna, todas. */
  reputation?: Reputation[];
}
