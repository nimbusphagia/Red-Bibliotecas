import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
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
    ToggleChip,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">Salida de {{ count }}</h2>
      <p hlmDialogDescription>Salen del inventario de la biblioteca. No se puede deshacer.</p>
    </div>

    <form id="exit-copies" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        @let noReason = submitted() && !reason();
        <div hlmField role="radiogroup" aria-labelledby="exit-reason" [forceInvalid]="noReason">
          <span hlmFieldLabel id="exit-reason">Motivo</span>
          <ul class="flex flex-wrap gap-2">
            @for (r of reasons; track r.reason) {
              @let checked = reason() === r.reason;
              <li class="flex">
                <button
                  hlmBadge
                  type="button"
                  variant="outline"
                  role="radio"
                  appToggleChip
                  [pressed]="checked"
                  [attr.aria-checked]="checked"
                  (click)="reason.set(r.reason)"
                >
                  {{ labels[r.reason] }}
                </button>
              </li>
            }
          </ul>
          @if (hint(); as text) {
            <p hlmFieldDescription>{{ text }}</p>
          }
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
  protected readonly reasons = EXIT_REASONS;
  protected readonly labels = MOVEMENT_REASONS;
  protected readonly reason = signal<ExitReason | undefined>(undefined);
  protected readonly hint = computed(
    () => EXIT_REASONS.find((r) => r.reason === this.reason())?.hint,
  );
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
