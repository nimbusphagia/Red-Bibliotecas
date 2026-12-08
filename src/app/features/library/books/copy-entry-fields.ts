import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import type { Library } from '../working-library';
import { ShelfService } from '../shelves/shelf.service';
import type { CopyEntry, EntryReason } from './book';

/** Lo que admite SpringLMS en un ingreso. */
const MAX_QUANTITY = 100;

export const REASONS: { value: EntryReason; label: string }[] = [
  { value: 'PURCHASE', label: 'Compra' },
  { value: 'DONATION', label: 'Donación' },
  { value: 'OTHER', label: 'Otro' },
];

/**
 * Un ingreso de ejemplares en la biblioteca: cantidad (de 1 a 100), motivo
 * (compra, de entrada) y estante (el general, de entrada, o `preferredShelf` si
 * la biblioteca lo tiene). `submit()` muestra
 * los errores y da el ingreso, o nada si falta algo. Se muestra con
 * `<app-copy-entry-fields>`.
 */
export function copyEntryForm(
  library: () => Library | undefined,
  preferredShelf: () => number | undefined = () => undefined,
) {
  const shelfService = inject(ShelfService);
  const quantity = signal(1);
  const reason = signal<EntryReason>('PURCHASE');
  const shelves = resource({
    params: library,
    loader: ({ params }) => shelfService.all(params),
  });
  /** El preferido, el general de entrada o el primero, si la biblioteca no tiene. */
  const shelfId = linkedSignal<number | undefined>(() => {
    const list = shelves.hasValue() ? shelves.value() : [];
    const preferred = preferredShelf();
    return (list.find((s) => s.id === preferred) ?? list.find((s) => s.default) ?? list[0])?.id;
  });
  /** El error sale al salir del campo o al intentar guardar. */
  const touched = signal(false);
  const valid = computed(() => {
    const n = quantity();
    return Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY;
  });

  /** Por qué no hay estante, al intentar guardar sin él. */
  const shelfError = computed(() => {
    if (!touched() || shelfId() !== undefined) return null;
    if (shelves.error()) return 'No se pudieron cargar los estantes.';
    if (!shelves.hasValue()) return 'Espera a que carguen los estantes.';
    return 'La biblioteca no tiene estantes: crea uno para poner los ejemplares.';
  });

  return {
    quantity,
    reason,
    shelves,
    shelfId,
    touched,
    showInvalid: computed(() => touched() && !valid()),
    shelfError,
    submit: (): CopyEntry | undefined => {
      touched.set(true);
      const shelf = shelfId();
      return valid() && shelf !== undefined
        ? { quantity: quantity(), reason: reason(), shelfId: shelf }
        : undefined;
    },
  };
}

export type CopyEntryForm = ReturnType<typeof copyEntryForm>;

/** Los campos de un ingreso de ejemplares (ver `copyEntryForm`). */
@Component({
  selector: 'app-copy-entry-fields',
  imports: [HlmFieldImports, HlmInputImports, HlmNativeSelectImports],
  host: { class: 'flex flex-col gap-5' },
  template: `
    @let f = form();
    @let quantityId = idPrefix() + '-quantity';
    @let reasonId = idPrefix() + '-reason';
    @let shelfId = idPrefix() + '-shelf';
    <div hlmField [forceInvalid]="f.showInvalid()">
      <label hlmFieldLabel [for]="quantityId">Cantidad</label>
      <input
        hlmInput
        type="number"
        inputmode="numeric"
        min="1"
        [id]="quantityId"
        [max]="max"
        [forceInvalid]="f.showInvalid()"
        [value]="f.quantity()"
        (input)="f.quantity.set($any($event.target).valueAsNumber)"
        (blur)="f.touched.set(true)"
      />
      <hlm-field-error [forceShow]="f.showInvalid()">
        Ingresa un número entre 1 y {{ max }}.
      </hlm-field-error>
    </div>

    <div class="grid gap-5 sm:grid-cols-2">
      <div hlmField>
        <label hlmFieldLabel [for]="reasonId">Motivo</label>
        <hlm-native-select
          class="w-full"
          [selectId]="reasonId"
          [value]="f.reason()"
          (valueChange)="f.reason.set($any($event))"
        >
          @for (r of reasons; track r.value) {
            <option hlmNativeSelectOption [value]="r.value" [selected]="r.value === f.reason()">
              {{ r.label }}
            </option>
          }
        </hlm-native-select>
      </div>
      <div hlmField [forceInvalid]="!!f.shelfError()">
        <label hlmFieldLabel [for]="shelfId">Estante</label>
        <hlm-native-select
          class="w-full"
          [selectId]="shelfId"
          [forceInvalid]="!!f.shelfError()"
          [disabled]="!f.shelves.hasValue()"
          [value]="f.shelfId()?.toString() ?? ''"
          (valueChange)="f.shelfId.set(Number($event) || undefined)"
        >
          @if (!f.shelves.hasValue()) {
            <option hlmNativeSelectOption value="">
              {{ f.shelves.error() ? 'No se pudieron cargar' : 'Cargando…' }}
            </option>
          }
          @for (s of f.shelves.hasValue() ? f.shelves.value() : []; track s.id) {
            <option hlmNativeSelectOption [value]="s.id" [selected]="s.id === f.shelfId()">
              {{ s.name }}
            </option>
          } @empty {
            @if (f.shelves.hasValue()) {
              <option hlmNativeSelectOption value="">Sin estantes</option>
            }
          }
        </hlm-native-select>
        <hlm-field-error [forceShow]="!!f.shelfError()">{{ f.shelfError() }}</hlm-field-error>
      </div>
    </div>
  `,
})
export class CopyEntryFields {
  readonly form = input.required<CopyEntryForm>();
  /** Para los ids de los campos, únicos en la página. */
  readonly idPrefix = input.required<string>();

  protected readonly max = MAX_QUANTITY;
  protected readonly reasons = REASONS;
  protected readonly Number = Number;
}
