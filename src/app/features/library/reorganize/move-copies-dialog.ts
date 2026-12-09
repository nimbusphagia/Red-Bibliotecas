import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, resource, signal } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { saver } from '../../../shared/forms/saver';
import { plural } from '../../../shared/utils/plural';
import { ShelfService } from '../shelves/shelf.service';
import type { Library } from '../working-library';

export interface MoveCopiesDialogData {
  library: Library;
  copyIds: number[];
}

/** Lo que se movió, con lo que cierra el diálogo. */
export interface MovedCopies {
  count: number;
  shelfName: string;
}

/**
 * Diálogo para elegir a qué estante pasan los ejemplares:
 * `inject(HlmDialogService).open(MoveCopiesDialog, { context })`. Si se movieron, se cierra con
 * cuántos y a qué estante (`MovedCopies`).
 */
@Component({
  selector: 'app-move-copies-dialog',
  imports: [HlmButtonImports, HlmDialogImports, HlmFieldImports, HlmNativeSelectImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">Mover {{ count }}</h2>
      <p hlmDialogDescription>Elige el estante al que pasan.</p>
    </div>

    <form id="move-copies" novalidate (submit)="$event.preventDefault(); save()">
      @let noShelf = submitted() && !shelfId();
      <div hlmField [forceInvalid]="noShelf">
        <label hlmFieldLabel for="move-shelf">Estante</label>
        <hlm-native-select
          class="w-full"
          selectId="move-shelf"
          [forceInvalid]="noShelf"
          [disabled]="!shelves.hasValue()"
          [value]="shelfId()"
          (valueChange)="shelfId.set($event ?? '')"
        >
          <option hlmNativeSelectOption value="">
            {{ shelves.error() ? 'No se pudieron cargar los estantes' : 'Elige un estante' }}
          </option>
          @for (s of shelves.value(); track s.id) {
            <option hlmNativeSelectOption [value]="s.id" [selected]="s.id.toString() === shelfId()">
              {{ s.default ? s.name + ' (general)' : s.name }}
            </option>
          }
        </hlm-native-select>
        <hlm-field-error [forceShow]="noShelf">Elige un estante.</hlm-field-error>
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
        form="move-copies"
        [disabled]="submission.saving() || !shelves.hasValue()"
        [attr.aria-busy]="submission.saving()"
      >
        Mover
      </button>
    </div>
  `,
})
export class MoveCopiesDialog {
  private readonly service = inject(ShelfService);
  private readonly data = injectBrnDialogContext<MoveCopiesDialogData>();
  protected readonly ref = inject<BrnDialogRef<MovedCopies | undefined>>(BrnDialogRef);

  protected readonly count = plural(this.data.copyIds.length, 'ejemplar', 'ejemplares');
  /** Los de la biblioteca, el general primero. */
  protected readonly shelves = resource({ loader: () => this.service.all(this.data.library) });
  /** El id, como texto: vacío es sin elegir. */
  protected readonly shelfId = signal('');

  /** El error del estante sale al intentar mover. */
  protected readonly submitted = signal(false);
  protected readonly submission = saver();

  protected async save() {
    this.submitted.set(true);
    const shelf = this.shelves.value()?.find((s) => s.id === Number(this.shelfId()));
    if (!shelf) return;
    const moved = await this.submission.run(
      () => this.service.move(this.data.copyIds, shelf.id, this.data.library),
      (error) =>
        error instanceof HttpErrorResponse && error.status === 400
          ? 'Alguno ya no está disponible (p. ej. se prestó), así que no se movió ninguno.'
          : 'No se pudieron mover. Intenta de nuevo.',
    );
    if (moved) this.ref.close({ count: this.data.copyIds.length, shelfName: shelf.name });
  }
}
