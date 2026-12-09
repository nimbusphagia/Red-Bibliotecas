import { Component, inject } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { saver } from '../../../shared/forms/saver';
import { plural } from '../../../shared/utils/plural';
import type { Library } from '../working-library';
import { LABEL_STATUSES, labelError, type LabelCopy } from './label';
import { LabelService } from './label.service';

export interface MarkPlacedDialogData {
  library: Library;
  copies: LabelCopy[];
}

/**
 * Confirmación antes de marcar los ejemplares como etiquetados:
 * `inject(HlmDialogService).open(MarkPlacedDialog, { context })`. Si se marcaron, se cierra con
 * `true`.
 */
@Component({
  selector: 'app-mark-placed-dialog',
  imports: [HlmButtonImports, HlmDialogImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">Actualizar {{ count }}</h2>
      <p hlmDialogDescription>
        Quedarán como «{{ labelled }}», con el tejuelo que les toca. Hazlo cuando ya lo tengan
        puesto.
      </p>
    </div>

    @if (submission.error(); as message) {
      <p role="alert" class="text-sm text-destructive">{{ message }}</p>
    }

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">Cancelar</button>
      <button
        hlmBtn
        type="button"
        [disabled]="submission.saving()"
        [attr.aria-busy]="submission.saving()"
        (click)="save()"
      >
        {{ submission.saving() ? 'Actualizando…' : 'Actualizar' }}
      </button>
    </div>
  `,
})
export class MarkPlacedDialog {
  private readonly service = inject(LabelService);
  private readonly data = injectBrnDialogContext<MarkPlacedDialogData>();
  protected readonly ref = inject<BrnDialogRef<boolean | undefined>>(BrnDialogRef);

  protected readonly count = plural(this.data.copies.length, 'ejemplar', 'ejemplares');
  protected readonly labelled = LABEL_STATUSES.LABELLED.label;
  protected readonly submission = saver();

  protected async save() {
    const placed = await this.submission.run(
      () => this.service.markPlaced(this.data.library, this.data.copies),
      labelError,
    );
    if (placed) this.ref.close(true);
  }
}
