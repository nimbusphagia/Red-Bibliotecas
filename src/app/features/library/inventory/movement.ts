import type { Status } from '../../../shared/ui/status-badge';
import type { Copy, CopyStatus } from '../copies/copy';

export type MovementType = 'ENTRY' | 'EXIT';
export type MovementReason =
  'PURCHASE' | 'DONATION' | 'RECOVERY' | 'LOSS' | 'DAMAGE' | 'DISCARD' | 'TRANSFER' | 'OTHER';

/** Una entrada o salida de ejemplares, firmada por quien la hizo; la fecha, en ISO. */
export interface Movement {
  id: number;
  libraryId: number;
  type: MovementType;
  reason: MovementReason;
  notes: string | null;
  signedById: number;
  signedByName: string;
  createdAt: string;
  copyCount: number;
}

/** Un ejemplar del movimiento, en el estante y el estado que tiene ahora. */
export interface MovementCopy {
  copyId: number;
  bookId: number;
  bookTitle: string | null;
  copyNumber: number;
  shelfId: number;
  shelfName: string;
  currentStatus: CopyStatus;
  label: Copy['label'];
}

export interface MovementDetail extends Omit<Movement, 'copyCount'> {
  copies: MovementCopy[];
}

/** Ejemplares movidos por motivo; las pérdidas recuperadas ya no cuentan. */
export type MovementStats = Record<MovementReason, number>;

/** Los motivos de una salida a mano; los traspasos y los préstamos sacan por su cuenta. */
export type ExitReason = Extract<MovementReason, 'LOSS' | 'DAMAGE' | 'DISCARD' | 'OTHER'>;

/** Los que SpringLMS deja sacar de una vez. */
export const MAX_EXITED = 100;

/** Cada motivo de salida, con lo que pasa con el ejemplar. */
export const EXIT_REASONS: { reason: ExitReason; hint: string }[] = [
  { reason: 'LOSS', hint: 'Queda como perdido y se puede recuperar.' },
  { reason: 'DAMAGE', hint: 'Se da de baja por estar dañado.' },
  { reason: 'DISCARD', hint: 'Se da de baja.' },
  { reason: 'OTHER', hint: 'Se da de baja; cuenta por qué en las notas.' },
];

/** Cómo se muestra cada tipo. */
export const MOVEMENT_TYPES: Record<MovementType, Status> = {
  ENTRY: { label: 'Entrada', dot: 'bg-reliable' },
  EXIT: { label: 'Salida', border: 'border-damaged/50', dot: 'bg-damaged' },
};

export const MOVEMENT_REASONS: Record<MovementReason, string> = {
  PURCHASE: 'Compra',
  DONATION: 'Donación',
  RECOVERY: 'Recuperación',
  LOSS: 'Pérdida',
  DAMAGE: 'Daño',
  DISCARD: 'Descarte',
  TRANSFER: 'Traspaso',
  OTHER: 'Otro',
};
