import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideTriangleAlert } from '@ng-icons/lucide';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { saver } from '../../../shared/forms/saver';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import { plural } from '../../../shared/utils/plural';
import type { Library } from '../working-library';
import { EXIT_REASONS, MOVEMENT_REASONS, type ExitReason } from './movement';
import { MovementService } from './movement.service';

export interface ExitCopiesDialogData {
  library: Library;
  copyIds: number[];
  /** El motivo ya elegido al abrirlo, p. ej. pérdida al llegar desde un ejemplar. */
  reason?: ExitReason;
}

/** La salida que se registró, con la que cierra el diálogo. */
export interface ExitedCopies {
  movementId: number;
  count: number;
  reason: ExitReason;
}

/**
 * Diálogo para elegir el motivo de la salida y, si hace falta, unas notas:
 * `inject(HlmDialogService).open(ExitCopiesDialog, { context })`. Si se registró, se cierra con
 * el movimiento, cuántos salieron y por qué (`ExitedCopies`).
 */
@Component({
  selector: 'app-exit-copies-dialog',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmTextareaImports,
    NgIcon,
    ToggleChip,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="flex items-center gap-2 text-lg">
        <ng-icon [svg]="icon" class="text-destructive" />
        Salida de {{ count }}
      </h2>
      <p hlmDialogDescription>
        Las salidas de inventario eliminan el ejemplar del sistema. Si el motivo es pérdida, se
        puede recuperar cuando se encuentre el ejemplar; de otro modo, las salidas son definitivas.
      </p>
    </div>

    <form id="exit-copies" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        @let noReason = submitted() && !reason();
        <div hlmField role="radiogroup" aria-labelledby="exit-reason" [forceInvalid]="noReason">
          <span hlmFieldLabel id="exit-reason">Motivo</span>
          <ul class="flex flex-wrap gap-2">
            @for (r of reasons; track r) {
              @let checked = reason() === r;
              <li class="flex">
                <button
                  hlmBadge
                  type="button"
                  variant="outline"
                  role="radio"
                  appToggleChip
                  [pressed]="checked"
                  [attr.aria-checked]="checked"
                  (click)="reason.set(r)"
                >
                  {{ labels[r] }}
                </button>
              </li>
            }
          </ul>
          <hlm-field-error [forceShow]="noReason">Elige un motivo.</hlm-field-error>
        </div>

        <div hlmField>
          <label hlmFieldLabel for="exit-notes">Notas</label>
          <textarea
            #notesBox
            hlmTextarea
            id="exit-notes"
            rows="3"
            maxlength="500"
            placeholder="Opcional"
            class="resize-none"
            [value]="notes()"
            (input)="notes.set(notesBox.value)"
          ></textarea>
          <p class="text-end text-xs text-muted-foreground tabular-nums">
            {{ notes().length }}/500
          </p>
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
        form="exit-copies"
        variant="destructive"
        [disabled]="submission.saving()"
        [attr.aria-busy]="submission.saving()"
      >
        Registrar salida
      </button>
    </div>
  `,
})
export class ExitCopiesDialog {
  private readonly service = inject(MovementService);
  private readonly data = injectBrnDialogContext<ExitCopiesDialogData>();
  protected readonly ref = inject<BrnDialogRef<ExitedCopies | undefined>>(BrnDialogRef);

  protected readonly count = plural(this.data.copyIds.length, 'ejemplar', 'ejemplares');
  protected readonly icon = lucideTriangleAlert;
  protected readonly reasons = EXIT_REASONS;
  protected readonly labels = MOVEMENT_REASONS;
  protected readonly reason = signal<ExitReason | undefined>(this.data.reason);
  protected readonly notes = signal('');

  /** El error del motivo sale al intentar registrar. */
  protected readonly submitted = signal(false);
  protected readonly submission = saver();

  protected async save() {
    this.submitted.set(true);
    const reason = this.reason();
    if (!reason) return;
    let movementId = 0;
    const saved = await this.submission.run(
      async () => {
        movementId = await this.service.registerExit(
          this.data.copyIds,
          reason,
          this.notes().trim(),
          this.data.library,
        );
      },
      (error) =>
        error instanceof HttpErrorResponse && error.status === 400
          ? 'Alguno ya no está disponible (p. ej. se prestó), así que no salió ninguno.'
          : error instanceof HttpErrorResponse && error.status === 403
            ? 'Solo el bibliotecario puede registrar salidas.'
            : 'No se pudo registrar la salida. Intenta de nuevo.',
    );
    if (saved) this.ref.close({ movementId, count: this.data.copyIds.length, reason });
  }
}
