import { Component, inject, signal } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { isConflict, saver } from '../../../shared/forms/saver';
import type { Option } from '../../../shared/models';

export interface NewOptionDialogData {
  /** «Nuevo escritor», «Nueva editorial»... */
  title: string;
  /** Lo que se había buscado, para empezar con eso. */
  text: string;
  /** Una persona pide nombre y apellido; lo demás, solo nombre. */
  person: boolean;
  /** Si además pide un código (obligatorio), como las categorías y subcategorías. */
  code?: boolean;
  /**
   * Crea la opción en el backend (`last` es `null` si no es una persona o no lo
   * tiene; `code`, si no se pide).
   */
  create: (name: { first: string; last: string | null; code: string | null }) => Promise<Option>;
}

/**
 * Diálogo para crear un autor, una editorial, una colección o una serie desde
 * el formulario de un libro: `inject(HlmDialogService).open(NewOptionDialog, { context })`.
 * Se cierra con la opción creada.
 */
@Component({
  selector: 'app-new-option-dialog',
  imports: [HlmButtonImports, HlmDialogImports, HlmFieldImports, HlmInputImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="text-lg">{{ data.title }}</h2>
    </div>

    <form id="new-option-form" novalidate (submit)="$event.preventDefault(); save()">
      <div hlmFieldGroup class="gap-5">
        @let noName = submitted() && !first().trim();
        <div hlmField [forceInvalid]="noName">
          <label hlmFieldLabel for="new-option-first">Nombre</label>
          <input
            #firstBox
            hlmInput
            id="new-option-first"
            autocomplete="off"
            maxlength="255"
            [forceInvalid]="noName"
            [value]="first()"
            (input)="first.set(firstBox.value)"
          />
          <hlm-field-error [forceShow]="noName">Ingresa el nombre.</hlm-field-error>
        </div>
        @if (data.code) {
          @let noCode = submitted() && !code().trim();
          <div hlmField [forceInvalid]="noCode">
            <label hlmFieldLabel for="new-option-code">Código</label>
            <input
              #codeBox
              hlmInput
              id="new-option-code"
              autocomplete="off"
              maxlength="255"
              [forceInvalid]="noCode"
              [value]="code()"
              (input)="code.set(codeBox.value)"
            />
            <hlm-field-error [forceShow]="noCode">Ingresa el código.</hlm-field-error>
          </div>
        }
        @if (data.person) {
          <div hlmField>
            <label hlmFieldLabel for="new-option-last">Apellido</label>
            <input
              #lastBox
              hlmInput
              id="new-option-last"
              autocomplete="off"
              maxlength="255"
              [value]="last()"
              (input)="last.set(lastBox.value)"
            />
          </div>
        }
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
        form="new-option-form"
        [disabled]="submission.saving()"
        [attr.aria-busy]="submission.saving()"
      >
        Crear
      </button>
    </div>
  `,
})
export class NewOptionDialog {
  protected readonly data = injectBrnDialogContext<NewOptionDialogData>();
  protected readonly ref = inject<BrnDialogRef<Option | undefined>>(BrnDialogRef);

  /** Para una persona, la primera palabra de lo buscado es el nombre y el resto, el apellido. */
  private readonly words = this.data.text.trim().split(/\s+/);
  protected readonly first = signal(this.data.person ? this.words[0] : this.data.text.trim());
  protected readonly last = signal(this.data.person ? this.words.slice(1).join(' ') : '');
  protected readonly code = signal('');

  /** El error del nombre sale al intentar crear. */
  protected readonly submitted = signal(false);
  protected readonly submission = saver();

  protected async save() {
    this.submitted.set(true);
    const first = this.first().trim();
    const code = this.data.code ? this.code().trim() : null;
    if (!first || code === '') return;
    const last = (this.data.person && this.last().trim()) || null;
    let created: Option | undefined;
    const saved = await this.submission.run(
      async () => (created = await this.data.create({ first, last, code })),
      (error) =>
        isConflict(error)
          ? this.data.code
            ? 'Ya existe con ese nombre o código: búscalo en la lista.'
            : 'Ya existe con ese nombre: búscalo en la lista.'
          : 'No se pudo crear. Intenta de nuevo.',
    );
    if (saved) this.ref.close(created);
  }
}
