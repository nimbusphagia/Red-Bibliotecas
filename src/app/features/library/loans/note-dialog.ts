import { afterNextRender, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideStickyNote } from '@ng-icons/lucide';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';

export interface NoteDialogData {
  note: string;
}

/**
 * Diálogo pequeño para la nota de un préstamo:
 * `inject(HlmDialogService).open(NoteDialog, { context: { note } })`. Se cierra con la
 * nota nueva (vacía si se borró), o sin nada si se cancela.
 */
@Component({
  selector: 'app-note-dialog',
  imports: [HlmButtonImports, HlmDialogImports, HlmTextareaImports, NgIcon],
  host: { class: 'flex flex-col gap-3' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="flex items-center gap-2 text-lg">
        <ng-icon [svg]="icon" />
        Nota
      </h2>
    </div>
    <div class="h-px bg-border" aria-hidden="true"></div>

    <form id="loan-note" class="flex flex-col gap-1.5" (submit)="$event.preventDefault(); save()">
      <textarea
        #noteBox
        hlmTextarea
        rows="4"
        maxlength="500"
        aria-label="Nota del préstamo"
        placeholder="Algo a tener en cuenta del préstamo..."
        class="resize-none"
        [value]="note()"
        (input)="note.set(noteBox.value)"
        (keydown.control.enter)="save()"
        (keydown.meta.enter)="save()"
      ></textarea>
      <p class="text-end text-xs text-muted-foreground tabular-nums">{{ note().length }}/500</p>
    </form>

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">Cancelar</button>
      <button hlmBtn type="submit" form="loan-note">Guardar</button>
    </div>
  `,
})
export class NoteDialog {
  protected readonly ref = inject<BrnDialogRef<string>>(BrnDialogRef);
  protected readonly note = signal(injectBrnDialogContext<NoteDialogData>().note);
  protected readonly icon = lucideStickyNote;
  private readonly noteBox = viewChild.required<ElementRef<HTMLTextAreaElement>>('noteBox');

  constructor() {
    // Al abrirse, el cursor ya está al final de la nota.
    afterNextRender(() => {
      const box = this.noteBox().nativeElement;
      box.focus();
      box.setSelectionRange(box.value.length, box.value.length);
    });
  }

  protected save() {
    this.ref.close(this.note().trim());
  }
}
