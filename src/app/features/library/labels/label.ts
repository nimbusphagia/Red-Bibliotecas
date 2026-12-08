import { HttpErrorResponse } from '@angular/common/http';
import {
  lucideCircleCheck,
  lucideCircleDashed,
  lucideCircleOff,
  lucideRefreshCw,
} from '@ng-icons/lucide';
import type { LabelState } from '../copies/copy';
import type { ShelfCopy } from '../shelves/shelf';
import type { Status } from '../../../shared/ui/status-badge';

/** Nombre de cada estado del tejuelo, en los filtros. */
export const LABEL_STATES: Record<LabelState, string> = {
  OUTDATED: 'Desactualizados',
  UNLABELLED: 'Sin etiquetar',
  NO_PATTERN: 'Sin patrón',
  LABELLED: 'Etiquetados',
};

/** Filtros de la lista de tejuelos; sin uno, todos. */
export interface LabelFilters {
  state?: LabelState;
  shelf?: { id: number; name: string };
}

/** Un ejemplar en la lista de tejuelos, con su estante. */
export interface LabelCopy extends ShelfCopy {
  shelf: { id: number; name: string };
}

/** Cómo se muestra el estado del tejuelo: en un badge o, donde no cabe, en un icono de su color. */
export const LABEL_STATUSES: Record<LabelState, Status & { icon: string; color: string }> = {
  LABELLED: {
    label: 'Etiquetado',
    description: 'Tiene puesto el tejuelo que le toca',
    dot: 'bg-reliable',
    icon: lucideCircleCheck,
    color: 'text-reliable',
  },
  OUTDATED: {
    label: 'Desactualizado',
    description: 'El tejuelo puesto ya no es el que le toca',
    border: 'border-outdated/50',
    dot: 'bg-outdated',
    icon: lucideRefreshCw,
    color: 'text-outdated',
  },
  UNLABELLED: {
    label: 'Sin etiquetar',
    description: 'Aún no tiene tejuelo puesto',
    dot: 'bg-damaged',
    icon: lucideCircleDashed,
    color: 'text-damaged',
  },
  NO_PATTERN: {
    label: 'Sin patrón',
    description: 'Su libro no tiene patrón de tejuelo en la biblioteca',
    icon: lucideCircleOff,
    color: 'text-muted-foreground',
  },
};

/** Por qué no se pudo imprimir o actualizar; el backend no marca ni imprime ninguno si falla uno. */
export const labelError = (error: unknown) => {
  if (!(error instanceof HttpErrorResponse)) return 'Algo salió mal. Intenta de nuevo.';
  switch (error.status) {
    case 400:
      return 'Alguno no tiene patrón, necesita actualizar el patrón o ya no está en los estantes.';
    case 409:
      return 'El tejuelo de alguno cambió; vuelve a imprimirlo.';
    default:
      return 'No se pudo completar. Intenta de nuevo.';
  }
};

/** Cifras de la cabecera: cuántos hay en cada estado. */
export type LabelStats = Record<'LABELLED' | 'UNLABELLED' | 'OUTDATED', number>;
