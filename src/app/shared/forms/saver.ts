import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';

/** Si el backend lo rechazó por chocar con otro, p. ej. un nombre repetido. */
export const isConflict = (error: unknown) =>
  error instanceof HttpErrorResponse && error.status === 409;

/**
 * Guardado de un formulario: `saving` mientras dura (no deja empezar otro) y, si falla,
 * el mensaje que da `message` en `error`.
 */
export function saver() {
  const saving = signal(false);
  const error = signal('');
  return {
    saving: saving.asReadonly(),
    error: error.asReadonly(),
    /** `true` si se guardó. */
    async run(save: () => Promise<unknown>, message: (error: unknown) => string) {
      if (saving()) return false;
      saving.set(true);
      error.set('');
      try {
        await save();
        return true;
      } catch (e) {
        error.set(message(e));
        return false;
      } finally {
        saving.set(false);
      }
    },
  };
}
