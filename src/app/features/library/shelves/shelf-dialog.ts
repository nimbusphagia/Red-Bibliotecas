import { Component, inject, signal } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { isConflict, saver } from '../../../shared/forms/saver';
import type { Library } from '../working-library';
import type { Shelf } from './shelf';
import { ShelfService } from './shelf.service';

export interface ShelfDialogData {
  library: Library;
  /** El que se edita; sin él, se crea uno. */
  shelf?: Shelf;
}

/**
 * Diálogo para crear o editar un estante de la biblioteca:
 * `inject(HlmDialogService).open(ShelfDialog, { context })`. Se cierra con `true` si se guardó.
 */
@Component({
  selector: 'app-shelf-dialog',
  imports: [HlmButtonImports, HlmDialogImports, HlmFieldImports, HlmInputImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">{{ shelf ? 'Editar estante' : 'Nuevo estante' }}</h2>
    </div>

    <form id="shelf-form" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        @let noName = submitted() && !name().trim();
        <div hlmField [forceInvalid]="noName">
          <label hlmFieldLabel for="shelf-name">Nombre</label>
          <input
            #nameBox
            hlmInput
            id="shelf-name"
            autocomplete="off"
            maxlength="255"
            [forceInvalid]="noName"
            [value]="name()"
            (input)="name.set(nameBox.value)"
          />
          <hlm-field-error [forceShow]="noName">Ingresa el nombre.</hlm-field-error>
        </div>

        <div hlmField>
          <label hlmFieldLabel for="shelf-description">Descripción (opcional)</label>
          <input
            #descriptionBox
            hlmInput
            id="shelf-description"
            autocomplete="off"
            maxlength="255"
            [value]="description()"
            (input)="description.set(descriptionBox.value)"
          />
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
        form="shelf-form"
        [disabled]="submission.saving()"
        [attr.aria-busy]="submission.saving()"
      >
        {{ shelf ? 'Guardar' : 'Crear' }}
      </button>
    </div>
  `,
})
export class ShelfDialog {
  private readonly service = inject(ShelfService);
  private readonly data = injectBrnDialogContext<ShelfDialogData>();
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);
  protected readonly shelf = this.data.shelf;

  protected readonly name = signal(this.shelf?.name ?? '');
  protected readonly description = signal(this.shelf?.description ?? '');

  /** Los errores de los campos salen al intentar guardar. */
  protected readonly submitted = signal(false);
  protected readonly submission = saver();

  protected async save() {
    this.submitted.set(true);
    const name = this.name().trim();
    if (!name) return;
    const form = { name, description: this.description().trim() || null };
    const saved = await this.submission.run(
      () =>
        this.shelf
          ? this.service.edit(this.shelf.id, form, this.data.library)
          : this.service.create(form, this.data.library),
      (error) =>
        isConflict(error)
          ? 'Ya hay un estante con ese nombre en la biblioteca.'
          : `No se pudo ${this.shelf ? 'guardar' : 'crear'} el estante. Intenta de nuevo.`,
    );
    if (saved) this.ref.close(true);
  }
}
