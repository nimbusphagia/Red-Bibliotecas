import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource } from '@angular/core';
import {
  disabled,
  form,
  FormField,
  max,
  maxLength,
  minLength,
  min,
  pattern,
  required,
  type FieldTree,
} from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import {
  lucideAlignLeft,
  lucideBarcode,
  lucideBook,
  lucideBookmark,
  lucideBrush,
  lucideBuilding2,
  lucideCalendar,
  lucideFileText,
  lucideFolder,
  lucideFolderTree,
  lucideHash,
  lucideLanguages,
  lucideLayers,
  lucideLibrary,
  lucideListOrdered,
  lucideMapPin,
  lucidePencil,
  lucideUserPen,
} from '@ng-icons/lucide';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelect, HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { FieldGroup } from '../../../shared/forms/field-group';
import { FieldIcon } from '../../../shared/ui/field-icon';
import { OptionList } from '../../../shared/forms/option-list';
import { OptionSearch } from '../../../shared/forms/option-search';
import { searchCountries, toCountry, type Option } from '../../../shared/models';
import type { BookForm } from './book';
import { BookService } from './book.service';
import { problem, same } from './label-pattern';
import { NewOptionDialog, type NewOptionDialogData } from './new-option-dialog';

/** Lo más largo que puede ser la descripción. */
const DESCRIPTION_MAX = 500;

const EMPTY: BookForm = {
  title: '',
  description: '',
  writers: [],
  illustrators: [],
  translators: [],
  editors: [],
  publisher: null,
  collection: null,
  collectionVolume: null,
  series: null,
  seriesVolume: null,
  category: null,
  subcategory: null,
  country: '',
  publicationYear: null,
  pageCount: null,
  isbn: '',
  deweyNumber: '',
  tags: [],
};

export const bookError = (error: unknown) => {
  const p = problem(error);
  if (p.code === 'LABEL_DATA_LOCKED')
    return 'Hay tejuelos puestos que usan estos datos: solo un administrador puede cambiarlos.';
  if (p.errors?.['isbn']) return 'El ISBN no es válido.';
  if (p.code === 'CONFLICT') return 'Ya hay otro libro con ese ISBN.';
  if (p.code === 'VALIDATION_FAILED' || p.code === 'BAD_REQUEST')
    return 'Revisa los datos del libro.';
  return 'No se pudo guardar el libro. Intenta de nuevo.';
};

/**
 * Los datos de un libro en un formulario, partiendo de `initial` (vacío mientras
 * no haya): `changed()` dice si se tocaron. Se muestra con `<app-book-fields>`.
 */
export function bookForm(initial: () => BookForm | undefined, options: { strict?: boolean } = {}) {
  const model = linkedSignal(() => initial() ?? EMPTY);
  const tree = form(model, (f) => {
    required(f.title, { message: 'Ingresa el título' });
    // En el alta se piden también, aunque el backend no los exige.
    if (options.strict) {
      required(f.publisher, { message: 'Elige la editorial' });
      minLength(f.writers, 1, { message: 'Agrega al menos un escritor' });
      required(f.deweyNumber, { message: 'Ingresa el número Dewey' });
      required(f.isbn, { message: 'Ingresa el ISBN' });
    }
    maxLength(f.title, 255, { message: 'Como mucho 255 caracteres' });
    maxLength(f.description, DESCRIPTION_MAX, {
      message: `Como mucho ${DESCRIPTION_MAX} caracteres`,
    });
    // Sin colección o serie no hay volumen.
    disabled(f.collectionVolume, { when: ({ valueOf }) => !valueOf(f.collection) });
    disabled(f.seriesVolume, { when: ({ valueOf }) => !valueOf(f.series) });
    min(f.collectionVolume, 1, { message: 'Debe ser mayor que 0' });
    min(f.seriesVolume, 1, { message: 'Debe ser mayor que 0' });
    min(f.publicationYear, 1, { message: 'Entre 1 y 2100' });
    max(f.publicationYear, 2100, { message: 'Entre 1 y 2100' });
    min(f.pageCount, 1, { message: 'Debe ser mayor que 0' });
    pattern(f.deweyNumber, /^[0-9]{3}(\.[0-9]+)?$/, { message: 'Como 863.64' });
    pattern(f.isbn, /^[0-9Xx\s-]{10,17}$/, { message: 'ISBN de 10 o 13 dígitos' });
  });
  const changed = computed(() => !same(model(), initial() ?? EMPTY));

  return {
    model,
    form: tree,
    changed,
    /** Con editorial, escritor, Dewey e ISBN obligatorios. */
    strict: !!options.strict,
    set: (changes: Partial<BookForm>) => model.update((m) => ({ ...m, ...changes })),
  };
}

export type BookFormState = ReturnType<typeof bookForm>;

/**
 * Los campos de un libro en dos columnas: detalles en la primera y clasificación
 * y descriptores en la segunda. Con `locked`, de solo lectura. Con `part`,
 * solo una de esas partes, sin tarjeta, como en los pasos del alta.
 */
@Component({
  selector: 'app-book-fields',
  imports: [
    FieldGroup,
    FieldIcon,
    FormField,
    HlmFieldImports,
    NgIcon,
    NgTemplateOutlet,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmTextareaImports,
    OptionList,
    OptionSearch,
  ],
  host: { '[class]': 'part() === "all" ? columns : steps' },
  template: `
    @let f = book().model();
    @let form = book().form;
    @let locked = this.locked();
    @let stepped = part() !== 'all';

    <ng-template #detailsFields>
      <fieldset hlmFieldGroup class="gap-5" [disabled]="locked">
        <!--
          Por grupos: título y descripción, autoría, edición, y colección y serie.
          A lo ancho, de a dos: el título con la autoría y la edición con la
          colección y la serie. Por pasos, con una línea entre grupos.
        -->
        <!-- El contenedor va afuera: un elemento no responde a su propio ancho. -->
        <div class="@container/details">
          <div class="grid gap-5 @2xl/details:grid-cols-2 @2xl/details:gap-x-10">
            <app-field-group class="@container/fields min-w-0" title="Título y descripción">
              <div class="flex flex-col gap-5">
                <div hlmField [forceInvalid]="!!error(form.title)">
                  <label hlmFieldLabel for="book-title">
                    <app-field-icon [svg]="icons.title" [filled]="!!f.title.trim()" [hue]="0" />
                    Título
                    <span class="text-destructive" aria-hidden="true">*</span>
                    <span class="sr-only">(obligatorio)</span>
                  </label>
                  <input
                    hlmInput
                    autocomplete="off"
                    id="book-title"
                    aria-required="true"
                    placeholder="Cien años de soledad"
                    [formField]="form.title"
                  />
                  <hlm-field-error [forceShow]="!!error(form.title)">
                    {{ error(form.title) }}
                  </hlm-field-error>
                </div>
                <div hlmField [forceInvalid]="!!error(form.description)">
                  <!-- Junto al label, cuántos caracteres van de los que admite. -->
                  <div class="flex items-center justify-between gap-2">
                    <label hlmFieldLabel for="book-description">
                      <app-field-icon
                        [svg]="icons.description"
                        [filled]="!!f.description.trim()"
                        [hue]="1"
                      />
                      Descripción
                    </label>
                    <span
                      class="text-xs text-muted-foreground tabular-nums"
                      [class.text-destructive]="f.description.length > descriptionMax"
                      [attr.aria-label]="
                        f.description.length + ' de ' + descriptionMax + ' caracteres'
                      "
                      >{{ f.description.length }}/{{ descriptionMax }}</span
                    >
                  </div>
                  <textarea
                    hlmTextarea
                    autocomplete="off"
                    id="book-description"
                    class="field-sizing-fixed h-20 min-h-0 resize-none overflow-y-auto"
                    placeholder="De qué trata el libro..."
                    rows="3"
                    [formField]="form.description"
                  ></textarea>
                  <hlm-field-error [forceShow]="!!error(form.description)">
                    {{ error(form.description) }}
                  </hlm-field-error>
                </div>
              </div>
            </app-field-group>
            @if (stepped) {
              <div class="@2xl/details:hidden" [class]="groupDivider" aria-hidden="true"></div>
            }
            <app-field-group class="@container/fields min-w-0" title="Autoría">
              <div class="grid gap-5 @sm/fields:grid-cols-2">
                <app-option-list
                  label="Escritor"
                  [required]="strict()"
                  [error]="error(form.writers)"
                  placeholder="Buscar escritor..."
                  [icon]="icons.writer"
                  [iconHue]="6"
                  plural="Escritores"
                  [value]="f.writers"
                  (valueChange)="set({ writers: $event })"
                  [fetchOptions]="searchAuthors"
                  createLabel="escritor"
                  (create)="createAuthor('writers', 'Nuevo escritor', $event)"
                />
                <app-option-list
                  label="Ilustrador"
                  placeholder="Buscar ilustrador..."
                  [icon]="icons.illustrator"
                  [iconHue]="7"
                  plural="Ilustradores"
                  [value]="f.illustrators"
                  (valueChange)="set({ illustrators: $event })"
                  [fetchOptions]="searchAuthors"
                  createLabel="ilustrador"
                  (create)="createAuthor('illustrators', 'Nuevo ilustrador', $event)"
                />
                <app-option-list
                  label="Traductor"
                  placeholder="Buscar traductor..."
                  [icon]="icons.translator"
                  [iconHue]="8"
                  plural="Traductores"
                  [value]="f.translators"
                  (valueChange)="set({ translators: $event })"
                  [fetchOptions]="searchAuthors"
                  createLabel="traductor"
                  (create)="createAuthor('translators', 'Nuevo traductor', $event)"
                />
                <app-option-list
                  label="Editor"
                  placeholder="Buscar editor..."
                  [icon]="icons.editor"
                  [iconHue]="9"
                  plural="Editores"
                  [value]="f.editors"
                  (valueChange)="set({ editors: $event })"
                  [fetchOptions]="searchAuthors"
                  createLabel="editor"
                  (create)="createAuthor('editors', 'Nuevo editor', $event)"
                />
              </div>
            </app-field-group>
            @if (stepped) {
              <div
                class="@2xl/details:col-span-full"
                [class]="groupDivider"
                aria-hidden="true"
              ></div>
            }
            <app-field-group class="@container/fields min-w-0" title="Edición">
              <div class="flex flex-col gap-5">
                <app-option-search
                  label="Editorial"
                  [required]="strict()"
                  [error]="error(form.publisher)"
                  placeholder="Buscar editorial..."
                  [icon]="icons.publisher"
                  [iconHue]="2"
                  [value]="f.publisher"
                  (valueChange)="
                    set({ publisher: $event, collection: null, collectionVolume: null })
                  "
                  [fetchOptions]="searchPublishers"
                  [disabled]="locked"
                  createLabel="editorial"
                  (create)="createPublisher($event)"
                />
                <div class="grid gap-5 @md/fields:grid-cols-3">
                  <div hlmField [forceInvalid]="!!error(form.publicationYear)">
                    <label hlmFieldLabel for="book-year">
                      <app-field-icon
                        [svg]="icons.year"
                        [filled]="f.publicationYear !== null"
                        [hue]="3"
                      />
                      Año
                    </label>
                    <input
                      hlmInput
                      autocomplete="off"
                      id="book-year"
                      type="number"
                      placeholder="1967"
                      [formField]="form.publicationYear"
                    />
                    <hlm-field-error [forceShow]="!!error(form.publicationYear)">
                      {{ error(form.publicationYear) }}
                    </hlm-field-error>
                  </div>
                  <app-option-search
                    label="País"
                    placeholder="Buscar país..."
                    [icon]="icons.country"
                    [iconHue]="4"
                    [value]="country()"
                    (valueChange)="set({ country: $event?.id ?? '' })"
                    [fetchOptions]="searchCountries"
                    [disabled]="locked"
                  />
                  <div hlmField [forceInvalid]="!!error(form.pageCount)">
                    <label hlmFieldLabel for="book-pages">
                      <app-field-icon
                        [svg]="icons.pages"
                        [filled]="f.pageCount !== null"
                        [hue]="5"
                      />
                      Páginas
                    </label>
                    <input
                      hlmInput
                      autocomplete="off"
                      id="book-pages"
                      type="number"
                      placeholder="471"
                      [formField]="form.pageCount"
                    />
                    <hlm-field-error [forceShow]="!!error(form.pageCount)">
                      {{ error(form.pageCount) }}
                    </hlm-field-error>
                  </div>
                </div>
              </div>
            </app-field-group>
            @if (stepped) {
              <div class="@2xl/details:hidden" [class]="groupDivider" aria-hidden="true"></div>
            }
            <app-field-group class="@container/fields min-w-0" title="Colección y serie">
              <div class="flex flex-col gap-5">
                <div class="grid gap-5 @sm/fields:grid-cols-[1fr_8rem]">
                  <div hlmField>
                    <label hlmFieldLabel for="book-collection">
                      <app-field-icon
                        [svg]="icons.collection"
                        [filled]="!!f.collection"
                        [hue]="10"
                      />
                      Colección
                    </label>
                    <hlm-native-select
                      #collectionSelect
                      class="w-full"
                      selectId="book-collection"
                      [disabled]="locked || !f.publisher"
                      [value]="f.collection?.id?.toString() ?? ''"
                      (change)="collectionChange($any($event.target), collectionSelect)"
                    >
                      <option hlmNativeSelectOption value="">Ninguna</option>
                      @for (o of collectionOptions(); track o.id) {
                        <option
                          hlmNativeSelectOption
                          [value]="o.id"
                          [selected]="o.id === f.collection?.id"
                        >
                          {{ o.label }}
                        </option>
                      }
                      <option hlmNativeSelectOption [value]="newOption">Crear colección…</option>
                    </hlm-native-select>
                  </div>
                  <div hlmField [forceInvalid]="!!error(form.collectionVolume)">
                    <label hlmFieldLabel for="book-collection-volume">
                      <app-field-icon
                        [svg]="icons.volume"
                        [filled]="f.collectionVolume !== null"
                        [hue]="11"
                      />
                      Volumen
                    </label>
                    <input
                      hlmInput
                      autocomplete="off"
                      id="book-collection-volume"
                      placeholder="1"
                      type="number"
                      [formField]="form.collectionVolume"
                    />
                    <hlm-field-error [forceShow]="!!error(form.collectionVolume)">
                      {{ error(form.collectionVolume) }}
                    </hlm-field-error>
                  </div>
                </div>
                <div class="grid gap-5 @sm/fields:grid-cols-[1fr_8rem]">
                  <app-option-search
                    label="Serie"
                    placeholder="Buscar serie..."
                    [icon]="icons.series"
                    [iconHue]="12"
                    [value]="f.series"
                    (valueChange)="
                      set({ series: $event, seriesVolume: $event ? f.seriesVolume : null })
                    "
                    [fetchOptions]="searchSeries()"
                    [disabled]="locked || !f.writers.length"
                    createLabel="serie"
                    (create)="createSeries($event)"
                  />
                  <div hlmField [forceInvalid]="!!error(form.seriesVolume)">
                    <label hlmFieldLabel for="book-series-volume">
                      <app-field-icon
                        [svg]="icons.volume"
                        [filled]="f.seriesVolume !== null"
                        [hue]="13"
                      />
                      Volumen
                    </label>
                    <input
                      hlmInput
                      autocomplete="off"
                      id="book-series-volume"
                      placeholder="1"
                      type="number"
                      [formField]="form.seriesVolume"
                    />
                    <hlm-field-error [forceShow]="!!error(form.seriesVolume)">
                      {{ error(form.seriesVolume) }}
                    </hlm-field-error>
                  </div>
                </div>
              </div>
            </app-field-group>
          </div>
        </div>
      </fieldset>
    </ng-template>

    <ng-template #classificationFields>
      <fieldset hlmFieldGroup class="gap-5" [disabled]="locked">
        <div class="grid gap-5 sm:grid-cols-2">
          <div hlmField>
            <label hlmFieldLabel for="book-category">
              <app-field-icon [svg]="icons.category" [filled]="!!f.category" [hue]="14" />
              Categoría
            </label>
            <hlm-native-select
              #categorySelect
              class="w-full"
              selectId="book-category"
              [disabled]="locked"
              [value]="f.category?.id?.toString() ?? ''"
              (change)="categoryChange($any($event.target), categorySelect)"
            >
              <option hlmNativeSelectOption value="">Ninguna</option>
              @for (o of categoryOptions(); track o.id) {
                <option hlmNativeSelectOption [value]="o.id" [selected]="o.id === f.category?.id">
                  {{ o.label }}
                </option>
              }
              <option hlmNativeSelectOption [value]="newOption">Crear categoría…</option>
            </hlm-native-select>
          </div>
          <div hlmField>
            <label hlmFieldLabel for="book-subcategory">
              <app-field-icon [svg]="icons.subcategory" [filled]="!!f.subcategory" [hue]="15" />
              Subcategoría
            </label>
            <hlm-native-select
              #subcategorySelect
              class="w-full"
              selectId="book-subcategory"
              [disabled]="locked || !f.category"
              [value]="f.subcategory?.id?.toString() ?? ''"
              (change)="subcategoryChange($any($event.target), subcategorySelect)"
            >
              <option hlmNativeSelectOption value="">Ninguna</option>
              @for (o of subcategoryOptions(); track o.id) {
                <option
                  hlmNativeSelectOption
                  [value]="o.id"
                  [selected]="o.id === f.subcategory?.id"
                >
                  {{ o.label }}
                </option>
              }
              <option hlmNativeSelectOption [value]="newOption">Crear subcategoría…</option>
            </hlm-native-select>
          </div>
          <div hlmField [forceInvalid]="!!error(form.deweyNumber)">
            <label hlmFieldLabel for="book-dewey">
              <app-field-icon [svg]="icons.dewey" [filled]="!!f.deweyNumber" [hue]="16" />
              Dewey
              @if (strict()) {
                <span class="text-destructive" aria-hidden="true">*</span>
                <span class="sr-only">(obligatorio)</span>
              }
            </label>
            <input
              hlmInput
              autocomplete="off"
              id="book-dewey"
              placeholder="863.64"
              [formField]="form.deweyNumber"
            />
            <hlm-field-error [forceShow]="!!error(form.deweyNumber)">
              {{ error(form.deweyNumber) }}
            </hlm-field-error>
          </div>
          <div hlmField [forceInvalid]="!!error(form.isbn)">
            <label hlmFieldLabel for="book-isbn">
              <app-field-icon [svg]="icons.isbn" [filled]="!!f.isbn" [hue]="17" />
              ISBN
              @if (strict()) {
                <span class="text-destructive" aria-hidden="true">*</span>
                <span class="sr-only">(obligatorio)</span>
              }
            </label>
            <input
              hlmInput
              autocomplete="off"
              id="book-isbn"
              placeholder="978-84-376-0494-7"
              [formField]="form.isbn"
            />
            <hlm-field-error [forceShow]="!!error(form.isbn)">
              {{ error(form.isbn) }}
            </hlm-field-error>
          </div>
        </div>
      </fieldset>
    </ng-template>

    <ng-template #tagsFields>
      <fieldset [disabled]="locked">
        <app-option-list
          label="Descriptores"
          placeholder="Buscar descriptor..."
          [icon]="icons.tags"
          [iconHue]="18"
          [value]="f.tags"
          (valueChange)="set({ tags: $event })"
          [fetchOptions]="searchTags"
          createLabel="descriptor"
          (create)="createTag($event)"
        />
      </fieldset>
    </ng-template>

    @switch (part()) {
      @case ('details') {
        <ng-container [ngTemplateOutlet]="detailsFields" />
      }
      @case ('classification') {
        <ng-container [ngTemplateOutlet]="classificationFields" />
        <ng-container [ngTemplateOutlet]="tagsFields" />
      }
      @default {
        <section [class]="card" aria-labelledby="book-details">
          <h2 id="book-details" [class]="cardTitle">Detalles</h2>
          <div [class]="divider" aria-hidden="true"></div>
          @if (locked) {
            <p class="px-4 pt-4 text-sm text-muted-foreground">
              Es un libro del catálogo compartido: sus datos no se pueden cambiar desde la
              institución.
            </p>
          }
          <div class="p-4"><ng-container [ngTemplateOutlet]="detailsFields" /></div>
        </section>

        <div class="flex flex-col gap-8">
          <section [class]="card" aria-labelledby="book-classification">
            <h2 id="book-classification" [class]="cardTitle">Clasificación</h2>
            <div [class]="divider" aria-hidden="true"></div>
            <div class="p-4"><ng-container [ngTemplateOutlet]="classificationFields" /></div>
          </section>

          <section [class]="card" aria-labelledby="book-tags">
            <h2 id="book-tags" [class]="cardTitle">Descriptores</h2>
            <div [class]="divider" aria-hidden="true"></div>
            <div class="p-4"><ng-container [ngTemplateOutlet]="tagsFields" /></div>
          </section>
        </div>
      }
    }
  `,
})
export class BookFields {
  private readonly service = inject(BookService);
  private readonly dialog = inject(HlmDialogService);

  readonly book = input.required<BookFormState>();
  readonly locked = input(false);
  /**
   * Todo, en tarjetas, o solo una parte, sin tarjeta (para un paso del alta):
   * los detalles o la clasificación con los descriptores.
   */
  readonly part = input<'all' | 'details' | 'classification'>('all');
  /**
   * Cuándo se ven los errores: sin él, al salir de cada campo; con él, solo
   * mientras sea true (p. ej. tras pulsar «Siguiente»).
   */
  readonly showErrors = input<boolean>();

  private readonly model = computed(() => this.book().model());
  protected readonly descriptionMax = DESCRIPTION_MAX;
  /** Editorial, escritor, Dewey e ISBN, obligatorios (en el alta). */
  protected readonly strict = computed(() => this.book().strict);

  protected set(changes: Partial<BookForm>) {
    this.book().set(changes);
  }

  /** Primer error del campo, ya tocado (o, con `showErrors`, cuando toca mostrarlos). */
  protected error(field: FieldTree<unknown>): string | null {
    const state = field();
    if (!(this.showErrors() ?? state.touched()) || !state.invalid()) return null;
    return state.errors().find((e) => e.message)?.message ?? null;
  }

  /** La opción elegida en un select (`''` es ninguna). */
  protected find(options: Option[], id: string | null | undefined): Option | null {
    return options.find((o) => String(o.id) === id) ?? null;
  }

  /**
   * Abre el diálogo para crear una opción que no está y, si se crea, se la da a
   * `then`. Con `keepOnOutside`, un click fuera no lo cierra.
   */
  private openNew(
    data: NewOptionDialogData,
    then: (created: Option) => void,
    keepOnOutside = false,
  ) {
    this.dialog
      .open(NewOptionDialog, {
        closeLabel: 'Cerrar',
        context: data,
        closeOnOutsidePointerEvents: !keepOnOutside,
      })
      .closed$.subscribe((created) => {
        if (created) then(created as Option);
      });
  }

  protected createAuthor(
    role: 'writers' | 'illustrators' | 'translators' | 'editors',
    title: string,
    text: string,
  ) {
    this.openNew(
      {
        title,
        text,
        person: true,
        create: ({ first, last }) =>
          this.service.createAuthor({ firstName: first, lastName: last }),
      },
      (author) => this.set({ [role]: [...this.model()[role], author] }),
    );
  }

  protected createTag(text: string) {
    this.openNew(
      {
        title: 'Nuevo descriptor',
        text,
        person: false,
        create: ({ first }) => this.service.createTag(first),
      },
      (tag) => this.set({ tags: [...this.model().tags, tag] }),
    );
  }

  protected createPublisher(text: string) {
    this.openNew(
      {
        title: 'Nueva editorial',
        text,
        person: false,
        create: ({ first }) => this.service.createPublisher(first),
      },
      (publisher) => this.set({ publisher, collection: null, collectionVolume: null }),
    );
  }

  /** En los selects de colección, categoría y subcategoría, la opción «Crear…». */
  protected readonly newOption = 'new';

  /**
   * Si en el `<select>` (el `change` sube al de spartan) se eligió «Crear…»,
   * lo vuelve a la opción elegida y dice que sí: la creada se elige al volver
   * del diálogo. También en el DOM, porque el binding no lo reescribe si su
   * valor no cambió, y al cancelar se quedaría en «Crear…».
   */
  private pickedNew(element: HTMLSelectElement, select: HlmNativeSelect, chosen: Option | null) {
    if (element.value !== this.newOption) return false;
    const current = chosen?.id?.toString() ?? '';
    select.value.set(current);
    element.value = current;
    return true;
  }

  protected collectionChange(element: HTMLSelectElement, select: HlmNativeSelect) {
    if (this.pickedNew(element, select, this.model().collection)) return this.createCollection();
    const id = element.value;
    this.set({
      collection: this.find(this.collectionOptions(), id),
      collectionVolume: id ? this.model().collectionVolume : null,
    });
  }

  protected categoryChange(element: HTMLSelectElement, select: HlmNativeSelect) {
    if (this.pickedNew(element, select, this.model().category)) return this.createCategory();
    this.set({ category: this.find(this.categoryOptions(), element.value), subcategory: null });
  }

  protected subcategoryChange(element: HTMLSelectElement, select: HlmNativeSelect) {
    if (this.pickedNew(element, select, this.model().subcategory)) return this.createSubcategory();
    this.set({ subcategory: this.find(this.subcategoryOptions(), element.value) });
  }

  /*
   * Los diálogos que se abren desde un select: el click que sigue a su `change`
   * cae fuera del diálogo, así que un click fuera no los cierra (si no, se
   * cerrarían nada más abrirse).
   */

  private createCategory() {
    this.openNew(
      {
        title: 'Nueva categoría',
        text: '',
        person: false,
        code: true,
        create: ({ first, code }) => this.service.createCategory(first, code ?? ''),
      },
      (category) => {
        this.set({ category, subcategory: null });
        this.categories.reload();
      },
      true,
    );
  }

  private createSubcategory() {
    const category = this.model().category;
    if (!category) return;
    this.openNew(
      {
        title: 'Nueva subcategoría',
        text: '',
        person: false,
        code: true,
        create: ({ first, code }) => this.service.createSubcategory(category.id, first, code ?? ''),
      },
      (subcategory) => {
        this.set({ subcategory });
        this.subcategories.reload();
      },
      true,
    );
  }

  private createCollection() {
    const publisher = this.model().publisher;
    if (!publisher) return;
    this.openNew(
      {
        title: 'Nueva colección',
        text: '',
        person: false,
        create: ({ first }) => this.service.createCollection(publisher.id, first),
      },
      (collection) => {
        this.set({ collection });
        this.collections.reload();
      },
      true,
    );
  }

  protected createSeries(text: string) {
    const authorId = this.authorId();
    if (authorId === undefined) return;
    this.openNew(
      {
        title: 'Nueva serie',
        text,
        person: false,
        create: ({ first }) => this.service.createSeries(authorId, first),
      },
      (series) => this.set({ series }),
    );
  }

  /** El país se guarda como su código ISO de 2 letras. */
  protected readonly country = computed(() => toCountry(this.model().country));

  protected readonly searchCountries = searchCountries;

  protected readonly searchAuthors = (s: string) => this.service.searchAuthors(s);
  protected readonly searchPublishers = (s: string) => this.service.searchPublishers(s);
  protected readonly searchTags = (s: string) => this.service.searchTags(s);
  /** Series del primer escritor, el autor del libro. */
  private readonly authorId = computed(() => this.model().writers[0]?.id);
  protected readonly searchSeries = computed(() => {
    const authorId = this.authorId();
    return (s: string) =>
      authorId === undefined ? Promise.resolve([]) : this.service.searchSeries(s, authorId);
  });

  private readonly publisherId = computed(() => this.model().publisher?.id);
  private readonly collections = resource({
    params: () => this.publisherId(),
    loader: ({ params }) => this.service.collections(params),
    defaultValue: [],
  });
  private readonly categories = resource({
    loader: () => this.service.categories(),
    defaultValue: [],
  });
  private readonly categoryId = computed(() => this.model().category?.id);
  private readonly subcategories = resource({
    params: () => this.categoryId(),
    loader: ({ params }) => this.service.subcategories(params),
    defaultValue: [],
  });
  /** Mientras cargan las listas, al menos la elegida, para que se vea. */
  protected readonly collectionOptions = computed(() =>
    withChosen(this.collections.value(), this.model().collection),
  );
  protected readonly categoryOptions = computed(() =>
    withChosen(this.categories.value(), this.model().category),
  );
  protected readonly subcategoryOptions = computed(() =>
    withChosen(this.subcategories.value(), this.model().subcategory),
  );

  /** Los de la ficha del libro donde se repiten. */
  protected readonly icons = {
    title: lucideBook,
    writer: lucideUserPen,
    illustrator: lucideBrush,
    translator: lucideLanguages,
    editor: lucidePencil,
    publisher: lucideBuilding2,
    year: lucideCalendar,
    country: lucideMapPin,
    pages: lucideFileText,
    description: lucideAlignLeft,
    collection: lucideLayers,
    series: lucideLibrary,
    volume: lucideListOrdered,
    category: lucideFolder,
    subcategory: lucideFolderTree,
    dewey: lucideHash,
    isbn: lucideBarcode,
    tags: lucideBookmark,
  };

  /** Detalles en una columna y clasificación y descriptores en la otra. */
  protected readonly columns =
    'grid items-start gap-8 @4xl/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]';
  /** Una parte sola, en una columna que crece hacia abajo. */
  protected readonly steps = 'flex flex-col gap-5';
  /** Por pasos, la línea antes de cada grupo de los detalles. */
  protected readonly groupDivider = 'h-px shrink-0 bg-border';
  protected readonly card = 'flex flex-col rounded-md border bg-card';
  protected readonly cardTitle = 'px-4 py-3.5 text-base font-medium';
  protected readonly divider = 'mx-4 h-px shrink-0 bg-border';
}

const withChosen = (options: Option[], chosen: Option | null): Option[] =>
  chosen && !options.some((o) => o.id === chosen.id) ? [chosen, ...options] : options;
