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
