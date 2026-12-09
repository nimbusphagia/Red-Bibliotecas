import { Component, inject, resource } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import type { Library } from '../working-library';
import { isConflict, saver } from '../../../shared/forms/saver';
import type { EntryReason } from './book';
import { BookService } from './book.service';
import { copyEntryForm } from './copy-entry-fields';
import { labelError, problem } from './label-pattern';
import { LabelPatternFields, labelPatternForm } from './label-pattern-fields';
import { LabelText } from './label-text';

export interface LabelDialogData {
  bookId: number;
  library: Library;
  /**
   * Al terminar el alta del libro: cuántos ejemplares registrar. El patrón se
   * crea con ellos (SpringLMS lo crea con el primer ingreso), con el motivo y en
   * el estante elegidos en el alta (si no, por compra y en el estante general).
   */
  copies?: number;
  reason?: EntryReason;
  shelfId?: number;
}

/** Los ejemplares a registrar al terminar el alta (`state.newCopies` de la página del libro). */
export type NewCopies = Pick<LabelDialogData, 'copies' | 'reason' | 'shelfId'>;

/**
 * Diálogo con el patrón de tejuelo de un libro en la biblioteca, sea del
 * catálogo compartido o de la institución:
 * `inject(HlmDialogService).open(LabelDialog, { context: { bookId, library } })`.
 * Como en la edición del libro: lo crea si aún no tiene o lo cambia (con
 * motivo), y se cierra con `true` si se guardó. Con `copies`, lo crea con la
 * sugerencia y esos ejemplares; si falla (p. ej. otro libro ya usa ese
 * tejuelo), sigue abierto para corregirlo.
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
      <h2 hlmDialogTitle class="text-lg">
        {{ creating ? 'Crea el tejuelo del libro' : 'Patrón de tejuelo' }}
      </h2>
      <p hlmDialogDescription>
        @if (creating) {
          Se crea con
          {{ data.copies === 1 ? 'su ejemplar' : 'sus ' + data.copies + ' ejemplares' }} en
          {{ data.library.name }}. Revisa la sugerencia antes de guardar.
        } @else {
          Si cambias el patrón, habrá que reemplazar los tejuelos ya colocados en sus ejemplares.
        }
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
          [creating]="creating"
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
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">
        {{ creating ? 'Más tarde' : 'Cancelar' }}
      </button>
      <button
        hlmBtn
        type="submit"
        form="label-edit"
        [disabled]="submission.saving() || !form.action()"
        [attr.aria-busy]="submission.saving()"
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
  protected readonly creating = this.data.copies !== undefined;

  protected readonly label = resource({
    loader: () => this.service.labelPattern(this.data.bookId, this.data.library),
  });
  protected readonly form = labelPatternForm(() =>
    this.label.hasValue() ? this.label.value() : undefined,
  );
  /** Con `copies`, el ingreso: el estante y el motivo del alta. */
  private readonly entry = copyEntryForm(
    () => this.data.library,
    () => this.data.shelfId,
  );

  protected readonly submission = saver();

  constructor() {
    if (this.creating) {
      this.form.create.set(true);
      this.entry.quantity.set(this.data.copies ?? 1);
      if (this.data.reason) this.entry.reason.set(this.data.reason);
    }
  }

  protected async save() {
    const action = this.form.action();
    if (!this.form.submit() || !action) return;
    const { parts, reason } = this.form.request(action);
    const { bookId, library } = this.data;
    if (!this.creating) {
      const saved = await this.submission.run(
        () => this.service.saveLabel(bookId, library, parts, reason),
        (error) => 'No se pudo guardar el tejuelo: ' + labelError(error),
      );
      if (saved) this.ref.close(true);
      return;
    }
    // Sin estante no hay ingreso: su motivo sale como el error del guardado.
    const entry = this.entry.submit();
    const saved = await this.submission.run(
      async () => {
        if (!entry) throw new Error('Sin estante');
        await this.service.addCopies(bookId, entry, library, parts);
      },
      (error) =>
        !entry
          ? (this.entry.shelfError() ?? 'No se pudo cargar el estante.')
          : isConflict(error) || problem(error).code === 'CONFLICT'
            ? 'Otro libro ya usa ese tejuelo: cambia alguna de sus partes (como el código Málaga) para que sea único.'
            : 'No se pudo crear el tejuelo: ' + labelError(error),
    );
    if (saved) this.ref.close(true);
  }
}
