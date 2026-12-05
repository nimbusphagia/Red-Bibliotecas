import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import type { Library } from '../working-library';
import type { EntryReason } from './book';
import { saver } from '../../../shared/forms/saver';
import { BookService } from './book.service';
import { ShelfService } from '../shelves/shelf.service';

/** Lo que admite SpringLMS en un ingreso. */
const MAX_QUANTITY = 100;

const REASONS: { value: EntryReason; label: string }[] = [
  { value: 'PURCHASE', label: 'Compra' },
  { value: 'DONATION', label: 'Donación' },
  { value: 'OTHER', label: 'Otro' },
];

export interface NewCopiesData {
  bookId: number;
  library: Library;
}

/**
 * Diálogo para dar de alta ejemplares de un libro en la biblioteca:
 * `inject(HlmDialogService).open(NewCopiesDialog, { context: { bookId, library } })`.
 * Pide la cantidad, el motivo (compra, de entrada) y el estante (el general,
 * de entrada), y se cierra con `true` si se registraron.
 */
@Component({
  selector: 'app-new-copies-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">Nuevos ejemplares</h2>
      <p hlmDialogDescription>Se agregan a {{ data.library.name }}.</p>
    </div>

    <form id="new-copies" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        <div hlmField [forceInvalid]="showInvalid()">
          <label hlmFieldLabel for="new-copies-quantity">Cantidad</label>
          <input
            hlmInput
            id="new-copies-quantity"
            type="number"
            inputmode="numeric"
            min="1"
            [max]="max"
            [forceInvalid]="showInvalid()"
            [value]="quantity()"
            (input)="quantity.set($any($event.target).valueAsNumber)"
            (blur)="touched.set(true)"
          />
          <hlm-field-error [forceShow]="showInvalid()">
            Ingresa un número entre 1 y {{ max }}.
          </hlm-field-error>
        </div>

        <div class="grid gap-5 sm:grid-cols-2">
          <div hlmField>
            <label hlmFieldLabel for="new-copies-reason">Motivo</label>
            <hlm-native-select
              class="w-full"
              selectId="new-copies-reason"
              [value]="reason()"
              (valueChange)="reason.set($any($event))"
            >
              @for (r of reasons; track r.value) {
                <option hlmNativeSelectOption [value]="r.value" [selected]="r.value === reason()">
                  {{ r.label }}
                </option>
              }
            </hlm-native-select>
          </div>
          <div hlmField>
            <label hlmFieldLabel for="new-copies-shelf">Estante</label>
            <hlm-native-select
              class="w-full"
              selectId="new-copies-shelf"
              [disabled]="!shelves.hasValue()"
              [value]="shelfId()?.toString() ?? ''"
              (valueChange)="shelfId.set(Number($event) || undefined)"
            >
              @if (!shelves.hasValue()) {
                <option hlmNativeSelectOption value="">
                  {{ shelves.error() ? 'No se pudieron cargar' : 'Cargando…' }}
                </option>
              }
              @for (s of shelves.value(); track s.id) {
                <option hlmNativeSelectOption [value]="s.id" [selected]="s.id === shelfId()">
                  {{ s.name }}
                </option>
              }
            </hlm-native-select>
          </div>
        </div>
      </div>
    </form>

    @if (submission.error(); as message) {
      <p role="alert" class="text-sm text-destructive">{{ message }}</p>
    }

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">Cancelar</button>
      <button
        hlmBtn
        type="submit"
        form="new-copies"
        [disabled]="submission.saving() || shelfId() === undefined"
      >
        Agregar
      </button>
    </div>
  `,
})
export class NewCopiesDialog {
  private readonly service = inject(BookService);
  private readonly shelfService = inject(ShelfService);
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);
  protected readonly data = injectBrnDialogContext<NewCopiesData>();
  protected readonly max = MAX_QUANTITY;
  protected readonly reasons = REASONS;
  protected readonly Number = Number;

  protected readonly quantity = signal(1);
  protected readonly reason = signal<EntryReason>('PURCHASE');

  protected readonly shelves = resource({
    loader: () => this.shelfService.all(this.data.library),
  });
  /** El general de entrada (o el primero, si la biblioteca no tiene). */
  protected readonly shelfId = linkedSignal<number | undefined>(() => {
    const shelves = this.shelves.hasValue() ? this.shelves.value() : [];
    return (shelves.find((s) => s.default) ?? shelves[0])?.id;
  });

  /** El error sale al salir del campo o al intentar agregar. */
  protected readonly touched = signal(false);
  protected readonly submission = saver();

  private readonly valid = computed(() => {
    const n = this.quantity();
    return Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY;
  });
  protected readonly showInvalid = computed(() => this.touched() && !this.valid());

  protected async save() {
    this.touched.set(true);
    const shelfId = this.shelfId();
    if (!this.valid() || shelfId === undefined) return;
    const saved = await this.submission.run(
      () =>
        this.service.addCopies(
          this.data.bookId,
          { quantity: this.quantity(), reason: this.reason(), shelfId },
          this.data.library,
        ),
      () => 'No se pudieron agregar los ejemplares. Intenta de nuevo.',
    );
    if (saved) this.ref.close(true);
  }
}
