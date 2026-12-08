import { HttpErrorResponse } from '@angular/common/http';
import type { Role } from '../../../core/auth/account';
import type { Status } from '../../../shared/ui/status-badge';

export type LoanStatus = 'OPEN' | 'OVERDUE' | 'CLOSED';
export type LoanOutcome = 'RETURNED' | 'RETURNED_DAMAGED' | 'LOST' | 'DISCARDED';

export interface LoanLine {
  id: number;
  copyId: number;
  bookId: number;
  bookTitle: string | null;
  /** El tejuelo que tiene puesto o, si no tiene, el que le toca; `null` sin patrón. */
  label: string | null;
  /** `null` si aún no se devuelve; las fechas, en ISO. */
  resolvedAt: string | null;
  outcome: LoanOutcome | null;
  daysLate: number | null;
}

/** Un préstamo, de uno o más ejemplares; las fechas, en ISO. */
export interface Loan {
  id: number;
  libraryId: number;
  visitorId: number;
  visitorName: string;
  /** Quien lo registró, del personal. */
  loanedByName: string;
  loanedByRole: Role;
  createdAt: string;
  expiresBy: string;
  status: LoanStatus;
  /** Con ejemplares sin devolver, hasta hoy; si no, los del que más tardó. */
  daysLate: number;
  lineCount: number;
  lines: LoanLine[];
}

/** Lo que cambia de un préstamo al devolver un ejemplar. */
export type LoanProgress = Pick<Loan, 'status' | 'lines'>;

/** Lo que se manda para registrar uno; el vencimiento lo pone el backend. */
export interface NewLoan {
  visitorId: number;
  copyIds: number[];
  notes?: string;
}

/** El mensaje para cuando el backend no deja registrarlo. */
export const newLoanError = (error: unknown) => {
  if (!(error instanceof HttpErrorResponse)) return 'Algo salió mal. Intenta de nuevo.';
  const code: unknown = error.error?.code;
  if (code === 'OVERDUE_LOANS')
    return 'El visitante tiene ejemplares atrasados; que los devuelva primero.';
  if (code === 'LOAN_LIMIT_EXCEEDED') return 'Son más libros de los que puede llevar el visitante.';
  if (error.status === 400 || error.status === 409)
    return 'Alguno de los ejemplares ya no se puede prestar o el visitante está inactivo.';
  return 'No se pudo registrar el préstamo. Intenta de nuevo.';
};

/** Cuántos préstamos hay de cada estado; los vencidos no cuentan como en curso. */
export interface LoanStats {
  open: number;
  overdue: number;
  closed: number;
}

/** Cómo se muestra cada estado. */
export const LOAN_STATUSES: Record<LoanStatus, Status> = {
  OPEN: { label: 'En curso', dot: 'bg-reliable' },
  OVERDUE: { label: 'Vencido', border: 'border-damaged/50', dot: 'bg-damaged' },
  CLOSED: { label: 'Cerrado' },
};

/** Qué pasó con cada ejemplar. */
export const LOAN_OUTCOMES: Record<LoanOutcome, Status> = {
  RETURNED: {
    label: 'Devuelto',
    description: 'Se devolvió en buen estado',
    dot: 'bg-reliable',
  },
  RETURNED_DAMAGED: {
    label: 'Devuelto con daños',
    description: 'Se devolvió, pero hay que repararlo',
    border: 'border-outdated/50',
    dot: 'bg-outdated',
  },
  LOST: {
    label: 'Perdido',
    description: 'No se devolvió y salió del inventario',
    border: 'border-damaged/50',
    dot: 'bg-damaged',
  },
  DISCARDED: {
    label: 'Descartado',
    description: 'Se dio de baja y salió del inventario',
    dot: 'bg-muted-foreground',
  },
};
