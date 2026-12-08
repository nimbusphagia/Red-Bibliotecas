import {
  booleanAttribute,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  lucideBook,
  lucideBookCopy,
  lucideCaseUpper,
  lucideFolder,
  lucideFolderTree,
  lucideHash,
  lucideListOrdered,
  lucideMessageSquareText,
  lucideUserPen,
} from '@ng-icons/lucide';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { Session } from '../../../core/auth/session';
import { FieldIcon } from '../../../shared/ui/field-icon';
import type { LabelPart, LabelPattern } from './book';
import { formParts, labelParts, PART_LABEL, same, valuesOf } from './label-pattern';

/**
 * Lo elegido en el formulario del patrón de tejuelo de `pattern` (sin él, aún cargando), lleno
 * con la sugerencia. Al guardar, `submit()` dice si se puede y `action()` qué hacer: crearlo
 * si aún no tiene y se pidió, o cambiarlo (con motivo) si se tocó.
 */
export function labelPatternForm(pattern: () => LabelPattern | undefined) {
  const session = inject(Session);
  const initial = computed(() => valuesOf(pattern()));
  // Si aún no tiene, el código Málaga llega vacío (no se deriva): se llena con el
  // primero sugerido, si se puede escribir (solo bibliotecarios).
  const values = linkedSignal(() => {
    const p = pattern();
    const v = initial();
    if (!p || p.existing || session.account()?.role !== 'LIBRARIAN') return v;
    const malaga = p.parts.find((part) => part.part === 'AUTHOR_MALAGA');
    const first = malaga?.suggestions[0]?.id;
    return first && !v.AUTHOR_MALAGA ? { ...v, AUTHOR_MALAGA: first } : v;
  });
  const create = signal(false);
  const reason = signal('');
  const tried = signal(false);
  const changed = computed(() => pattern() !== undefined && !same(values(), initial()));
  const action = computed<'create' | 'customize' | null>(() => {
    const p = pattern();
    if (!p) return null;
    if (!p.existing) return create() ? 'create' : null;
    return changed() ? 'customize' : null;
  });
  // El motivo solo se pide (y se ve) al cambiar uno que ya existe: al crearlo,
  // las partes cambiadas, como el código Málaga sugerido, no lo necesitan.
  const reasonMissing = computed(() => tried() && action() === 'customize' && !reason().trim());

  return {
    values,
    create,
    reason,
    changed,
    reasonMissing,
    action,
    setPart: (part: LabelPart, value: string) => values.update((v) => ({ ...v, [part]: value })),
    /** Muestra los errores; `false` si falta algo. */
    submit: () => {
      tried.set(true);
      return !reasonMissing();
    },
    /** Lo que se manda a `BookService.saveLabel`. */
    request: (a: 'create' | 'customize') => ({
      parts: labelParts(a, values(), initial()),
      reason: a === 'customize' ? reason().trim() : null,
    }),
  };
}

export type LabelPatternForm = ReturnType<typeof labelPatternForm>;

/**
 * El icono de cada parte en su label, como en el formulario del libro, y su
 * tono cuando tiene valor (ver `FieldIcon`).
 */
const PART_ICON: Record<LabelPart, { icon: string; hue: number }> = {
  CATEGORY: { icon: lucideFolder, hue: 0 },
  SUBCATEGORY: { icon: lucideFolderTree, hue: 1 },
  DEWEY: { icon: lucideHash, hue: 2 },
  AUTHOR_LETTERS: { icon: lucideCaseUpper, hue: 3 },
  AUTHOR_MALAGA: { icon: lucideUserPen, hue: 4 },
  TITLE: { icon: lucideBook, hue: 5 },
  COLLECTION_VOLUME: { icon: lucideListOrdered, hue: 6 },
  SERIES_VOLUME: { icon: lucideListOrdered, hue: 7 },
  COPY_NUMBER: { icon: lucideBookCopy, hue: 8 },
};

/**
 * Campos del patrón de tejuelo: crearlo, si aún no tiene, o cambiar sus partes (solo
 * bibliotecarios) con el motivo.
 */
@Component({
  selector: 'app-label-pattern-fields',
  imports: [FieldIcon, HlmFieldImports, HlmInputImports, HlmNativeSelectImports],
  host: { class: 'flex flex-col gap-5' },
  template: `
    @let l = pattern();
    @let f = form();
    @if (!l.existing && !creating()) {
      <label class="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          class="size-4 accent-primary"
          [checked]="f.create()"
          (change)="f.create.set($any($event.target).checked)"
        />
        El libro aún no tiene tejuelo en {{ libraryName() }}: crearlo al guardar
      </label>
    } @else if (!librarian()) {
      <p class="text-sm text-muted-foreground">
        Solo un bibliotecario puede cambiar el patrón de tejuelo.
      </p>
    }
    @let locked = l.existing ? !librarian() : !f.create();
    <fieldset class="grid gap-5 sm:grid-cols-2" [disabled]="locked">
      @for (p of parts(); track p.part) {
        @let id = idPrefix() + '-' + p.part;
        <div hlmField>
          <label hlmFieldLabel [for]="id">
            <app-field-icon
              [svg]="partIcon[p.part].icon"
              [filled]="!!f.values()[p.part]"
              [hue]="partIcon[p.part].hue"
            />
            {{ partLabel[p.part] }}
            @if (p.required) {
              <span class="sr-only">(obligatorio)</span>
            }
          </label>
          @if (p.editable) {
            <!-- Un valor propio, solo bibliotecarios: los demás, el sugerido. -->
            <input
              hlmInput
              [disabled]="locked || !librarian()"
              maxlength="50"
              [id]="id"
              [attr.list]="id + '-options'"
              [value]="f.values()[p.part] ?? ''"
              (input)="f.setPart(p.part, $any($event.target).value)"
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
              [disabled]="!p.derived.length || locked"
              [value]="f.values()[p.part] ?? ''"
              (valueChange)="f.setPart(p.part, $event ?? '')"
            >
              @if (!p.derived.length) {
                <option hlmNativeSelectOption value="">Sin dato</option>
              }
              @for (v of p.derived; track v) {
                <option hlmNativeSelectOption [value]="v" [selected]="v === f.values()[p.part]">
                  {{ v }}
                </option>
              }
            </hlm-native-select>
          }
        </div>
      }
    </fieldset>
    @if (l.existing && f.changed()) {
      @let reasonId = idPrefix() + '-reason';
      <div hlmField [forceInvalid]="f.reasonMissing()">
        <label hlmFieldLabel [for]="reasonId">
          <app-field-icon [svg]="reasonIcon" [filled]="!!f.reason().trim()" [hue]="9" />
          Motivo del cambio
        </label>
        <input
          hlmInput
          [id]="reasonId"
          [forceInvalid]="f.reasonMissing()"
          [value]="f.reason()"
          (input)="f.reason.set($any($event.target).value)"
        />
        <hlm-field-error [forceShow]="f.reasonMissing()">
          Indica por qué cambia el tejuelo.
        </hlm-field-error>
      </div>
    }
  `,
})
export class LabelPatternFields {
  private readonly session = inject(Session);

  readonly pattern = input.required<LabelPattern>();
  readonly form = input.required<LabelPatternForm>();
  readonly libraryName = input.required<string>();
  /** Para los ids de los campos, únicos en la página. */
  readonly idPrefix = input.required<string>();
  /** En el alta del libro: se crea sin preguntar (con `form.create` ya puesto). */
  readonly creating = input(false, { transform: booleanAttribute });

  protected readonly librarian = computed(() => this.session.account()?.role === 'LIBRARIAN');
  protected readonly parts = computed(() => formParts(this.pattern()));
  protected readonly partLabel = PART_LABEL;
  protected readonly partIcon = PART_ICON;
  protected readonly reasonIcon = lucideMessageSquareText;
}
