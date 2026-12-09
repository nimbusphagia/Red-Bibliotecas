import { Component, inject } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import type { Library } from '../working-library';
import { saver } from '../../../shared/forms/saver';
import { BookService } from './book.service';
import { CopyEntryFields, copyEntryForm } from './copy-entry-fields';

export interface NewCopiesData {
  bookId: number;
  library: Library;
}

/**
 * Diálogo para dar de alta ejemplares de un libro en la biblioteca:
 * `inject(HlmDialogService).open(NewCopiesDialog, { context: { bookId, library } })`.
 * Pide la cantidad, el motivo y el estante (ver `copyEntryForm`), y se cierra
 * con `true` si se registraron.
 */
@Component({
  selector: 'app-new-copies-dialog',
  imports: [CopyEntryFields, HlmButtonImports, HlmDialogImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">Nuevos ejemplares</h2>
      <p hlmDialogDescription>Se agregan a {{ data.library.name }}.</p>
    </div>

    <form id="new-copies" novalidate (submit)="$event.preventDefault(); save()">
      <app-copy-entry-fields idPrefix="new-copies" [form]="entry" />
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
        [disabled]="submission.saving() || entry.shelfId() === undefined"
        [attr.aria-busy]="submission.saving()"
      >
        Agregar
      </button>
    </div>
  `,
})
export class NewCopiesDialog {
  private readonly service = inject(BookService);
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);
  protected readonly data = injectBrnDialogContext<NewCopiesData>();

  protected readonly entry = copyEntryForm(() => this.data.library);
  protected readonly submission = saver();

  protected async save() {
    const entry = this.entry.submit();
    if (!entry) return;
    const saved = await this.submission.run(
      () => this.service.addCopies(this.data.bookId, entry, this.data.library),
      () => 'No se pudieron agregar los ejemplares. Intenta de nuevo.',
    );
    if (saved) this.ref.close(true);
  }
}
