import { lucidePrinter, lucideRefreshCw, lucideTag } from '@ng-icons/lucide';

export type CopyStatus = 'AVAILABLE' | 'ON_LOAN' | 'LOST' | 'DISCARDED' | 'TRANSFERRED';

/**
 * Estado del tejuelo según lo puesto en el ejemplar y lo que da el patrón del
 * libro para su número.
 */
export type LabelState = 'NO_PATTERN' | 'UNLABELLED' | 'LABELLED' | 'OUTDATED';

/** Un ejemplar, con lo que necesitan sus acciones; los de un libro o un estante suman lo suyo. */
export interface Copy {
  id: number;
  copyNumber: number;
  /** Con el daño sin reparar. */
  damaged: boolean;
  onLoan: boolean;
  label: {
    state: LabelState;
    /** El que toca según el patrón; `null` sin patrón. */
    text: string | null;
    /** El que tiene puesto; `null` si no tiene. */
    placedText: string | null;
  };
}

/** Ejemplar de SpringLMS (`CopyResponse`), en la lista de un libro o de un estante. */
export interface CopyResponse {
  id: number;
  copyNumber: number;
  status: CopyStatus;
  damagedAt: string | null;
  label: Copy['label'];
}

export const toCopy = (c: CopyResponse): Copy => ({
  id: c.id,
  copyNumber: c.copyNumber,
  damaged: c.damagedAt !== null,
  onLoan: c.status === 'ON_LOAN',
  label: c.label,
});

/** El tejuelo que tiene puesto o, sin él, el que toca; `null` sin patrón. */
export const shownLabel = (c: Pick<Copy, 'label'>) => c.label.placedText ?? c.label.text;

/** Acción del tejuelo según su estado. */
export const LABEL_ACTIONS: Record<LabelState, { label: string; icon: string }> = {
  LABELLED: { label: 'Imprimir', icon: lucidePrinter },
  OUTDATED: { label: 'Actualizar', icon: lucideRefreshCw },
  UNLABELLED: { label: 'Etiquetar', icon: lucideTag },
  NO_PATTERN: { label: 'Etiquetar', icon: lucideTag },
};

/** Actualizar, con el borde y el icono de color; etiquetar e imprimir, sin. */
export const LABEL_BUTTON: Record<LabelState, string> = {
  NO_PATTERN: '',
  UNLABELLED: '',
  OUTDATED: 'border-outdated/50 text-outdated hover:text-outdated dark:border-outdated/50',
  LABELLED: '',
};

/**
 * Lista de ejemplares en filas que son subgrids de la lista, así que cada columna mide lo que su
 * dato más ancho y alinean entre filas; cada lista pone sus columnas.
 */
export const COPY_LIST = 'grid gap-y-2 p-3';
const ROW = 'col-span-full grid grid-cols-subgrid items-center rounded-md border px-3 py-2 text-sm';
export const COPY_ROW = `${ROW} bg-muted/10`;
/** Los seleccionados, con el fondo más oscuro y un toque del primario en el borde. */
export const SELECTED_COPY_ROW = `${ROW} border-primary/30 bg-background`;
/** Los que salieron del inventario, apagados y sin fondo. */
export const GONE_COPY_ROW = `${ROW} text-muted-foreground`;
