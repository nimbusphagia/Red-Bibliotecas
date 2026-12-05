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
}

/** Cifras de los visitantes activos de la institución. */
export interface VisitorStats {
  total: number;
  reliable: number;
  atRisk: number;
  withOverdueLoans: number;
  withIncidents: number;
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
