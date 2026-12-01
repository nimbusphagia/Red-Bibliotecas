import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { Session } from '../../../core/auth/session';
import type { Library } from '../working-library';
import type { LabelPart } from './book';
import { BookService } from './book.service';
import { formParts, labelError, labelParts, PART_LABEL, same, valuesOf } from './label-pattern';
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
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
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
      <div role="alert" class="flex items-center gap-3 text-sm text-muted-foreground">
        No se pudo cargar el tejuelo
        <button hlmBtn type="button" variant="outline" size="sm" (click)="label.reload()">
          Reintentar
        </button>
      </div>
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
        @if (!l.existing) {
          <label class="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              class="size-4 accent-primary"
              [checked]="createLabel()"
              (change)="createLabel.set($any($event.target).checked)"
            />
            El libro aún no tiene tejuelo en {{ data.library.name }}: crearlo al guardar
          </label>
        } @else if (!librarian()) {
          <p class="text-sm text-muted-foreground">
            Solo un bibliotecario puede cambiar el patrón de tejuelo.
          </p>
        }
        <fieldset
          class="grid gap-5 sm:grid-cols-2"
          [disabled]="l.existing ? !librarian() : !createLabel()"
        >
          @for (p of formParts(l); track p.part) {
            @let id = 'label-edit-' + p.part;
            <div hlmField>
              <label hlmFieldLabel [for]="id">
                {{ partLabel[p.part] }}
                @if (p.required) {
                  <span class="sr-only">(obligatorio)</span>
                }
              </label>
              @if (p.editable) {
                <input
                  hlmInput
                  maxlength="50"
                  [id]="id"
                  [attr.list]="id + '-options'"
                  [value]="labelValues()[p.part] ?? ''"
                  (input)="setPart(p.part, $any($event.target).value)"
                />
                <datalist [id]="id + '-options'">
                  @for (v of p.derived; track v) {
                    <option [value]="v"></option>
                  }
                  @for (s of p.suggestions; track s.id) {
                    <option [value]="s.id">{{ s.detail }}</option>
                  }
                </datalist>
              } @else {
                <hlm-native-select
                  class="w-full"
                  [selectId]="id"
                  [disabled]="!p.derived.length || (l.existing ? !librarian() : !createLabel())"
                  [value]="labelValues()[p.part] ?? ''"
                  (valueChange)="setPart(p.part, $event ?? '')"
                >
                  @if (!p.derived.length) {
                    <option hlmNativeSelectOption value="">Sin dato</option>
                  }
                  @for (v of p.derived; track v) {
                    <option
                      hlmNativeSelectOption
                      [value]="v"
                      [selected]="v === labelValues()[p.part]"
                    >
                      {{ v }}
                    </option>
                  }
                </hlm-native-select>
              }
            </div>
          }
        </fieldset>
        @if (l.existing && labelChanged()) {
          <div hlmField [forceInvalid]="reasonMissing()">
            <label hlmFieldLabel for="label-edit-reason">Motivo del cambio</label>
            <input
              hlmInput
              id="label-edit-reason"
              [forceInvalid]="reasonMissing()"
              [value]="labelReason()"
              (input)="labelReason.set($any($event.target).value)"
            />
            <hlm-field-error [forceShow]="reasonMissing()">
              Indica por qué cambia el tejuelo.
            </hlm-field-error>
          </div>
        }
      </form>
    } @else {
      <div role="status" aria-label="Cargando tejuelo" class="grid gap-5 sm:grid-cols-2">
        <div hlmSkeleton class="h-9"></div>
        <div hlmSkeleton class="h-9"></div>
      </div>
    }

    @if (saveError(); as message) {
      <p role="alert" class="text-sm text-destructive">{{ message }}</p>
    }

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="ref.close()">Cancelar</button>
      <button hlmBtn type="submit" form="label-edit" [disabled]="saving() || !action()">
        {{ saving() ? 'Guardando…' : 'Guardar' }}
      </button>
    </div>
  `,
})
export class LabelDialog {
  private readonly service = inject(BookService);
  private readonly session = inject(Session);
  protected readonly ref = inject<BrnDialogRef<boolean>>(BrnDialogRef);
  protected readonly data = injectBrnDialogContext<LabelDialogData>();
  protected readonly partLabel = PART_LABEL;
  protected readonly formParts = formParts;

  protected readonly label = resource({
    loader: () => this.service.labelPattern(this.data.bookId, this.data.library),
  });
  protected readonly librarian = computed(() => this.session.account()?.role === 'LIBRARIAN');

  protected readonly labelValues = linkedSignal(() => valuesOf(this.label.value()));
  protected readonly createLabel = signal(false);
  protected readonly labelReason = signal('');
  protected readonly labelChanged = computed(
    () => this.label.hasValue() && !same(this.labelValues(), valuesOf(this.label.value())),
  );
  private readonly triedSave = signal(false);
  protected readonly reasonMissing = computed(
    () => this.triedSave() && this.labelChanged() && !this.labelReason().trim(),
  );
  /** Qué hacer con el tejuelo al guardar. */
  protected readonly action = computed<'create' | 'customize' | null>(() => {
    const pattern = this.label.value();
    if (!pattern) return null;
    if (!pattern.existing) return this.createLabel() ? 'create' : null;
    return this.labelChanged() ? 'customize' : null;
  });

  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected setPart(part: LabelPart, value: string) {
    this.labelValues.update((v) => ({ ...v, [part]: value }));
  }

  protected async save() {
    this.triedSave.set(true);
    const action = this.action();
    if (!action || this.saving() || this.reasonMissing()) return;
    this.saving.set(true);
    this.saveError.set(null);
    try {
      await this.service.saveLabel(
        this.data.bookId,
        this.data.library,
        labelParts(action, this.labelValues(), valuesOf(this.label.value())),
        action === 'customize' ? this.labelReason().trim() : null,
      );
      this.ref.close(true);
    } catch (error) {
      this.saveError.set('No se pudo guardar el tejuelo: ' + labelError(error));
    } finally {
      this.saving.set(false);
    }
  }
}
