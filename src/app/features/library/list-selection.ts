import { computed, linkedSignal } from '@angular/core';
import type { Library } from './working-library';

/**
 * El elemento de una lista de la biblioteca de trabajo que se ve en el detalle de al lado:
 * el que se pulsó (o `initialId`, p. ej. el de la ruta) y, sin ninguno, el primero.
 */
export function listSelection<T extends { id: number; libraryId: number }>(
  items: () => T[],
  library: () => Library | undefined,
  initialId?: number,
) {
  /** Al cambiar de biblioteca, ninguno. */
  const pickedId = linkedSignal<unknown, number | undefined>({
    source: library,
    computation: (_, previous) => (previous?.source ? undefined : initialId),
  });
  /** Si deja de estar en la lista (p. ej. al buscar), ya no cuenta. */
  const picked = computed(() => items().find((i) => i.id === pickedId()));
  /** Al cambiar de biblioteca, la lista aún trae los de la anterior. */
  const selected = computed(() => picked() ?? items().find((i) => i.libraryId === library()?.id));
  return { pickedId, picked, selected };
}
