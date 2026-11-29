import { Component, computed, input } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';

/**
 * Primer error de un campo de Signal Forms, cuando ya fue tocado (al salir de
 * él o al enviar): `<app-field-errors [field]="form.name" />`.
 */
@Component({
  selector: 'app-field-errors',
  template: `
    @if (message(); as message) {
      <p aria-live="polite">{{ message }}</p>
    }
  `,
})
export class FieldErrors<T> {
  readonly field = input.required<FieldTree<T>>();

  protected readonly message = computed(() => {
    const state = this.field()();
    if (!state.touched() || !state.invalid()) return null;
    return state.errors().find((e) => e.message)?.message ?? null;
  });
}
