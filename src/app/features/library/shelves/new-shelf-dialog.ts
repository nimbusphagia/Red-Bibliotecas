import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import type { Library } from '../working-library';
import { ShelfService } from './shelf.service';

export interface NewShelfDialogData {
  library: Library;
}

/**
 * Diálogo para crear un estante en la biblioteca:
 * `inject(HlmDialogService).open(NewShelfDialog, { context })`. Se cierra con `true` si se creó.
 */
@Component({
  selector: 'app-new-shelf-dialog',
  imports: [HlmButtonImports, HlmDialogImports, HlmFieldImports, HlmInputImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">Nuevo estante</h2>
    </div>

    <form id="new-shelf" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        @let noName = submitted() && !name().trim();
        <div hlmField [forceInvalid]="noName">
          <label hlmFieldLabel for="new-shelf-name">Nombre</label>
          <input
            #nameBox
            hlmInput
            id="new-shelf-name"
            autocomplete="off"
            maxlength="255"
            [forceInvalid]="noName"
            [value]="name()"
            (input)="name.set(nameBox.value)"
          />
          <hlm-field-error [forceShow]="noName">Ingresa el nombre.</hlm-field-error>
        </div>

        <div hlmField>
          <label hlmFieldLabel for="new-shelf-description">Descripción (opcional)</label>
          <input
            #descriptionBox
            hlmInput
            id="new-shelf-description"
            autocomplete="off"
            maxlength="255"
            [value]="description()"
            (input)="description.set(descriptionBox.value)"
          />
        </div>
      </div>
    </form>

    @if (error(); as message) {
      <p role="alert" class="text-sm text-destructive">{{ message }}</p>
    }

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">Cancelar</button>
      <button hlmBtn type="submit" form="new-shelf" [disabled]="saving()">Crear</button>
    </div>
  `,
})
export class NewShelfDialog {
  private readonly service = inject(ShelfService);
  private readonly data = injectBrnDialogContext<NewShelfDialogData>();
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);

  protected readonly name = signal('');
  protected readonly description = signal('');

  /** Los errores de los campos salen al intentar crear. */
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected async save() {
    this.submitted.set(true);
    const name = this.name().trim();
    if (!name || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    try {
      await this.service.create(
        { name, description: this.description().trim() || null },
        this.data.library,
      );
      this.ref.close(true);
    } catch (error) {
      const taken = error instanceof HttpErrorResponse && error.status === 409;
      this.error.set(
        taken
          ? 'Ya hay un estante con ese nombre en la biblioteca.'
          : 'No se pudo crear el estante. Intenta de nuevo.',
      );
    } finally {
      this.saving.set(false);
    }
  }
}
