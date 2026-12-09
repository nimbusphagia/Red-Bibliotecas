import { afterNextRender, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { isConflict, saver } from '../../../shared/forms/saver';
import type { Library } from '../working-library';
import { type CopyCondition, CopyService } from './copy.service';

export interface ConditionDialogData {
  library: Library;
  copyId: number;
  condition: CopyCondition;
}

const TEXTS: Record<CopyCondition, { title: string; description: string; action: string }> = {
  damage: {
    title: 'Reportar daño',
    description: 'Queda dañado hasta que se repare.',
    action: 'Reportar',
  },
  repair: {
    title: 'Reparar',
    description: 'Vuelve a quedar en buen estado.',
    action: 'Reparar',
  },
};

/**
 * Diálogo con el motivo para reportar un ejemplar dañado o darlo por reparado:
 * `inject(HlmDialogService).open(ConditionDialog, { context })`. Se cierra con `true` si se guardó.
 */
@Component({
  selector: 'app-condition-dialog',
  imports: [HlmButtonImports, HlmDialogImports, HlmFieldImports, HlmTextareaImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">{{ texts.title }} #{{ data.copyId }}</h2>
      <p hlmDialogDescription>{{ texts.description }}</p>
    </div>

    <form id="condition-form" novalidate (submit)="$event.preventDefault(); save()">
      @let noReason = submitted() && !reason().trim();
      <div hlmField [forceInvalid]="noReason">
        <label hlmFieldLabel for="condition-reason">Motivo</label>
        <textarea
          #reasonBox
          hlmTextarea
          id="condition-reason"
          rows="3"
          maxlength="500"
          class="resize-none"
          [forceInvalid]="noReason"
          [value]="reason()"
          (input)="reason.set(reasonBox.value)"
          (keydown.control.enter)="save()"
          (keydown.meta.enter)="save()"
        ></textarea>
        <hlm-field-error [forceShow]="noReason">Ingresa el motivo.</hlm-field-error>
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
        form="condition-form"
        [variant]="data.condition === 'damage' ? 'destructive' : 'default'"
        [disabled]="submission.saving()"
        [attr.aria-busy]="submission.saving()"
      >
        {{ texts.action }}
      </button>
    </div>
  `,
})
export class ConditionDialog {
  private readonly service = inject(CopyService);
  protected readonly data = injectBrnDialogContext<ConditionDialogData>();
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);
  protected readonly texts = TEXTS[this.data.condition];

  protected readonly reason = signal('');
  /** Los errores de los campos salen al intentar guardar. */
  protected readonly submitted = signal(false);
  protected readonly submission = saver();
  private readonly reasonBox = viewChild.required<ElementRef<HTMLTextAreaElement>>('reasonBox');

  constructor() {
    afterNextRender(() => this.reasonBox().nativeElement.focus());
  }

  protected async save() {
    this.submitted.set(true);
    const reason = this.reason().trim();
    if (!reason) return;
    const { library, copyId, condition } = this.data;
    const saved = await this.submission.run(
      () => this.service.setCondition(library, copyId, condition, reason),
      (error) =>
        isConflict(error)
          ? condition === 'damage'
            ? 'El ejemplar ya estaba dañado.'
            : 'El ejemplar ya no estaba dañado.'
          : 'No se pudo guardar. Intenta de nuevo; un ejemplar prestado no se puede cambiar.',
    );
    if (saved) this.ref.close(true);
  }
}
