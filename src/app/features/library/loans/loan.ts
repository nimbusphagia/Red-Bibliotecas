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
  createdAt: string;
  expiresBy: string;
  status: LoanStatus;
  lineCount: number;
  /** Los que faltan devolver. */
  openLineCount: number;
}

/** Cómo se muestra cada estado. */
export const LOAN_STATUSES: Record<LoanStatus, Status> = {
  OPEN: { label: 'En curso', dot: 'bg-primary' },
  OVERDUE: { label: 'Vencido', border: 'border-damaged/50', dot: 'bg-damaged' },
  CLOSED: { label: 'Cerrado' },
};

/** Qué pasó con cada ejemplar. */
export const LOAN_OUTCOMES: Record<LoanOutcome, string> = {
  RETURNED: 'Devuelto',
  RETURNED_DAMAGED: 'Devuelto con daños',
  LOST: 'Perdido',
  DISCARDED: 'Descartado',
};

const DATE = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** Fecha ISO como «3 dic 2026». */
export const loanDate = (iso: string): string => DATE.format(new Date(iso));
