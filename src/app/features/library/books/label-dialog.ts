import { Component, inject, resource } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import type { Library } from '../working-library';
import { saver } from '../../../shared/forms/saver';
import { BookService } from './book.service';
import { labelError } from './label-pattern';
import { LabelPatternFields, labelPatternForm } from './label-pattern-fields';
import { LabelText } from './label-text';

export interface LabelDialogData {
  bookId: number;
  library: Library;
}

/**
 * Diálogo con el patrón de tejuelo de un libro en la biblioteca, para los del
 * catálogo compartido, que no tienen más que editar:
 * `inject(HlmDialogService).open(LabelDialog, { context: { bookId, library } })`.
 * Como en la edición del libro: lo crea si aún no tiene o lo cambia (con
 * motivo), y se cierra con `true` si se guardó.
 */
@Component({
  selector: 'app-label-dialog',
  imports: [
    RetryAlert,
    HlmButtonImports,
    HlmDialogImports,
    LabelPatternFields,
    HlmSkeletonImports,
    LabelText,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">Patrón de tejuelo</h2>
      <p hlmDialogDescription>
        Los detalles de este libro vienen del catálogo público, por lo que solo puedes editar su
        patrón de tejuelo.
      </p>
    </div>

    @if (label.error()) {
      <app-retry-alert message="No se pudo cargar el tejuelo" (retry)="label.reload()" />
    } @else if (label.value(); as l) {
      <form
        id="label-edit"
        novalidate
        class="flex flex-col gap-5"
        (submit)="$event.preventDefault(); save()"
      >
        <p class="text-sm text-muted-foreground">
          {{ l.existing ? 'Tejuelo actual' : 'Tejuelo sugerido' }}:
          <app-label-text class="text-foreground" [text]="l.text" />
        </p>
        <app-label-pattern-fields
          idPrefix="label-edit"
          [pattern]="l"
          [form]="form"
          [libraryName]="data.library.name"
        />
      </form>
    } @else {
      <div role="status" aria-label="Cargando tejuelo" class="grid gap-5 sm:grid-cols-2">
        <div hlmSkeleton class="h-9"></div>
        <div hlmSkeleton class="h-9"></div>
      </div>
    }

    @if (submission.error(); as message) {
      <p role="alert" class="text-sm text-destructive">{{ message }}</p>
    }

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">Cancelar</button>
      <button
        hlmBtn
        type="submit"
        form="label-edit"
        [disabled]="submission.saving() || !form.action()"
      >
        {{ submission.saving() ? 'Guardando…' : 'Guardar' }}
      </button>
    </div>
  `,
})
export class LabelDialog {
  private readonly service = inject(BookService);
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);
  protected readonly data = injectBrnDialogContext<LabelDialogData>();

  protected readonly label = resource({
    loader: () => this.service.labelPattern(this.data.bookId, this.data.library),
  });
  protected readonly form = labelPatternForm(() =>
    this.label.hasValue() ? this.label.value() : undefined,
  );

  protected readonly submission = saver();

  protected async save() {
    const action = this.form.action();
    if (!this.form.submit() || !action) return;
    const { parts, reason } = this.form.request(action);
    const saved = await this.submission.run(
      () => this.service.saveLabel(this.data.bookId, this.data.library, parts, reason),
      (error) => 'No se pudo guardar el tejuelo: ' + labelError(error),
    );
    if (saved) this.ref.close(true);
  }
}
