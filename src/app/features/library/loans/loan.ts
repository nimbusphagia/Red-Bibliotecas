import type { Role } from '../../../core/auth/account';
import type { Status } from '../../../shared/ui/status-badge';

export type LoanStatus = 'OPEN' | 'OVERDUE' | 'CLOSED';
export type LoanOutcome = 'RETURNED' | 'RETURNED_DAMAGED' | 'LOST' | 'DISCARDED';

export interface LoanLine {
  id: number;
  copyId: number;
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

/** Un préstamo en la lista: cuántos ejemplares tiene, sin decir cuáles. */
export interface LoanListItem {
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
  lineCount: number;
}

/** Cómo se muestra cada estado. */
export const LOAN_STATUSES: Record<LoanStatus, Status> = {
  OPEN: { label: 'En curso', dot: 'bg-primary' },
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

const DATE = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** Fecha ISO como «3 dic 2026». */
export const loanDate = (iso: string): string => DATE.format(new Date(iso));

/** Días de calendario desde que venció, como los cuenta SpringLMS al devolver; 0 si no ha vencido. */
export function daysOverdue(expiresBy: string): number {
  const days = (new Date().setHours(0, 0, 0, 0) - new Date(expiresBy).setHours(0, 0, 0, 0)) / 864e5;
  // Redondeado: con un cambio de hora de por medio, no sale exacto.
  return Math.max(0, Math.round(days));
}
