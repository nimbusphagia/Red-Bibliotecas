import { Component, computed, inject, input, linkedSignal, resource } from '@angular/core';
import {
  disabled,
  form,
  FormField,
  max,
  maxLength,
  min,
  pattern,
  required,
  type FieldTree,
} from '@angular/forms/signals';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { OptionList } from '../../../shared/forms/option-list';
import { OptionSearch } from '../../../shared/forms/option-search';
import type { Option } from '../../../shared/models';
import type { BookForm } from './book';
import { BookService } from './book.service';
import { problem, same } from './label-pattern';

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
export function bookForm(initial: () => BookForm | undefined) {
  const model = linkedSignal(() => initial() ?? EMPTY);
  const tree = form(model, (f) => {
    required(f.title, { message: 'Ingresa el título' });
    maxLength(f.title, 255, { message: 'Como mucho 255 caracteres' });
    // Sin colección o serie no hay volumen.
    disabled(f.collectionVolume, { when: ({ valueOf }) => !valueOf(f.collection) });
    disabled(f.seriesVolume, { when: ({ valueOf }) => !valueOf(f.series) });
    min(f.collectionVolume, 1, { message: 'Debe ser mayor que 0' });
    min(f.seriesVolume, 1, { message: 'Debe ser mayor que 0' });
    min(f.publicationYear, 1, { message: 'Entre 1 y 2100' });
    max(f.publicationYear, 2100, { message: 'Entre 1 y 2100' });
    min(f.pageCount, 1, { message: 'Debe ser mayor que 0' });
    maxLength(f.country, 2);
    pattern(f.country, /^[A-Za-z]{2}$/, { message: 'Código de 2 letras (AR, ES...)' });
    pattern(f.deweyNumber, /^[0-9]{3}(\.[0-9]+)?$/, { message: 'Como 863.64' });
    pattern(f.isbn, /^[0-9Xx\s-]{10,17}$/, { message: 'ISBN de 10 o 13 dígitos' });
  });
  const changed = computed(() => !same(model(), initial() ?? EMPTY));

  return {
    model,
    form: tree,
    changed,
    set: (changes: Partial<BookForm>) => model.update((m) => ({ ...m, ...changes })),
  };
}

export type BookFormState = ReturnType<typeof bookForm>;

/**
 * Los campos de un libro en dos columnas: detalles en la primera y clasificación
 * y descriptores en la segunda, que termina con lo que se le pase dentro. Con
 * `locked`, de solo lectura.
 */
@Component({
  selector: 'app-book-fields',
  imports: [
    FormField,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmTextareaImports,
    OptionList,
    OptionSearch,
  ],
  host: { class: 'grid items-start gap-8 @4xl/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' },
  template: `
    @let f = book().model();
    @let form = book().form;
    @let locked = this.locked();
    <div class="flex flex-col gap-8">
      <section [class]="card" aria-labelledby="book-details">
        <h2 id="book-details" [class]="cardTitle">Detalles</h2>
        <div [class]="divider" aria-hidden="true"></div>
        @if (locked) {
          <p class="px-4 pt-4 text-sm text-muted-foreground">
            Es un libro del catálogo compartido: sus datos no se pueden cambiar desde la
            institución, solo su tejuelo.
          </p>
        }
        <fieldset hlmFieldGroup class="gap-5 p-4" [disabled]="locked">
          <div hlmField [forceInvalid]="!!error(form.title)">
            <label hlmFieldLabel for="book-title">Título</label>
            <input hlmInput id="book-title" [formField]="form.title" />
            <hlm-field-error [forceShow]="!!error(form.title)">
              {{ error(form.title) }}
            </hlm-field-error>
          </div>
          <div hlmField>
            <label hlmFieldLabel for="book-description">Descripción</label>
            <textarea
              hlmTextarea
              id="book-description"
              rows="3"
              [formField]="form.description"
            ></textarea>
          </div>
          <div class="grid gap-5 sm:grid-cols-2">
            <app-option-list
              label="Escritores"
              [value]="f.writers"
              (valueChange)="set({ writers: $event })"
              [fetchOptions]="searchAuthors"
            />
            <app-option-list
              label="Ilustradores"
              [value]="f.illustrators"
              (valueChange)="set({ illustrators: $event })"
              [fetchOptions]="searchAuthors"
            />
            <app-option-list
              label="Traductores"
              [value]="f.translators"
              (valueChange)="set({ translators: $event })"
              [fetchOptions]="searchAuthors"
            />
            <app-option-list
              label="Editores"
              [value]="f.editors"
              (valueChange)="set({ editors: $event })"
              [fetchOptions]="searchAuthors"
            />
          </div>
          <app-option-search
            label="Editorial"
            [value]="f.publisher"
            (valueChange)="set({ publisher: $event, collection: null, collectionVolume: null })"
            [fetchOptions]="searchPublishers"
            [disabled]="locked"
          />
          <div class="grid gap-5 sm:grid-cols-[1fr_8rem]">
            <div hlmField>
              <label hlmFieldLabel for="book-collection">Colección</label>
              <hlm-native-select
                class="w-full"
                selectId="book-collection"
                [disabled]="locked || !f.publisher"
                [value]="f.collection?.id?.toString() ?? ''"
                (valueChange)="
                  set({
                    collection: find(collectionOptions(), $event),
                    collectionVolume: $event ? f.collectionVolume : null,
                  })
                "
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
              </hlm-native-select>
            </div>
            <div hlmField [forceInvalid]="!!error(form.collectionVolume)">
              <label hlmFieldLabel for="book-collection-volume">Volumen</label>
              <input
                hlmInput
                id="book-collection-volume"
                type="number"
                [formField]="form.collectionVolume"
              />
              <hlm-field-error [forceShow]="!!error(form.collectionVolume)">
                {{ error(form.collectionVolume) }}
              </hlm-field-error>
            </div>
          </div>
          <div class="grid gap-5 sm:grid-cols-[1fr_8rem]">
            <app-option-search
              label="Serie"
              [value]="f.series"
              (valueChange)="set({ series: $event, seriesVolume: $event ? f.seriesVolume : null })"
              [fetchOptions]="searchSeries()"
              [disabled]="locked || !f.writers.length"
            />
            <div hlmField [forceInvalid]="!!error(form.seriesVolume)">
              <label hlmFieldLabel for="book-series-volume">Volumen</label>
              <input
                hlmInput
                id="book-series-volume"
                type="number"
                [formField]="form.seriesVolume"
              />
              <hlm-field-error [forceShow]="!!error(form.seriesVolume)">
                {{ error(form.seriesVolume) }}
              </hlm-field-error>
            </div>
          </div>
          <div class="grid gap-5 sm:grid-cols-3">
            <div hlmField [forceInvalid]="!!error(form.publicationYear)">
              <label hlmFieldLabel for="book-year">Año</label>
              <input hlmInput id="book-year" type="number" [formField]="form.publicationYear" />
              <hlm-field-error [forceShow]="!!error(form.publicationYear)">
                {{ error(form.publicationYear) }}
              </hlm-field-error>
            </div>
            <div hlmField [forceInvalid]="!!error(form.country)">
              <label hlmFieldLabel for="book-country">País</label>
              <input
                hlmInput
                id="book-country"
                placeholder="AR"
                class="uppercase"
                [formField]="form.country"
              />
              <hlm-field-error [forceShow]="!!error(form.country)">
                {{ error(form.country) }}
              </hlm-field-error>
            </div>
            <div hlmField [forceInvalid]="!!error(form.pageCount)">
              <label hlmFieldLabel for="book-pages">Páginas</label>
              <input hlmInput id="book-pages" type="number" [formField]="form.pageCount" />
              <hlm-field-error [forceShow]="!!error(form.pageCount)">
                {{ error(form.pageCount) }}
              </hlm-field-error>
            </div>
          </div>
        </fieldset>
      </section>
    </div>

    <div class="flex flex-col gap-8">
      <section [class]="card" aria-labelledby="book-classification">
        <h2 id="book-classification" [class]="cardTitle">Clasificación</h2>
        <div [class]="divider" aria-hidden="true"></div>
        <fieldset hlmFieldGroup class="gap-5 p-4" [disabled]="locked">
          <div class="grid gap-5 sm:grid-cols-2">
            <div hlmField>
              <label hlmFieldLabel for="book-category">Categoría</label>
              <hlm-native-select
                class="w-full"
                selectId="book-category"
                [disabled]="locked"
                [value]="f.category?.id?.toString() ?? ''"
                (valueChange)="
                  set({ category: find(categoryOptions(), $event), subcategory: null })
                "
              >
                <option hlmNativeSelectOption value="">Ninguna</option>
                @for (o of categoryOptions(); track o.id) {
                  <option hlmNativeSelectOption [value]="o.id" [selected]="o.id === f.category?.id">
                    {{ o.label }}
                  </option>
                }
              </hlm-native-select>
            </div>
            <div hlmField>
              <label hlmFieldLabel for="book-subcategory">Subcategoría</label>
              <hlm-native-select
                class="w-full"
                selectId="book-subcategory"
                [disabled]="locked || !f.category"
                [value]="f.subcategory?.id?.toString() ?? ''"
                (valueChange)="set({ subcategory: find(subcategoryOptions(), $event) })"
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
              </hlm-native-select>
            </div>
            <div hlmField [forceInvalid]="!!error(form.deweyNumber)">
              <label hlmFieldLabel for="book-dewey">Dewey</label>
              <input hlmInput id="book-dewey" placeholder="863.64" [formField]="form.deweyNumber" />
              <hlm-field-error [forceShow]="!!error(form.deweyNumber)">
                {{ error(form.deweyNumber) }}
              </hlm-field-error>
            </div>
            <div hlmField [forceInvalid]="!!error(form.isbn)">
              <label hlmFieldLabel for="book-isbn">ISBN</label>
              <input hlmInput id="book-isbn" [formField]="form.isbn" />
              <hlm-field-error [forceShow]="!!error(form.isbn)">
                {{ error(form.isbn) }}
              </hlm-field-error>
            </div>
          </div>
        </fieldset>
      </section>

      <section [class]="card" aria-labelledby="book-tags">
        <h2 id="book-tags" [class]="cardTitle">Descriptores</h2>
        <div [class]="divider" aria-hidden="true"></div>
        <fieldset class="p-4" [disabled]="locked">
          <app-option-list
            label="Descriptores"
            [value]="f.tags"
            (valueChange)="set({ tags: $event })"
            [fetchOptions]="searchTags"
          />
        </fieldset>
      </section>

      <ng-content />
    </div>
  `,
})
export class BookFields {
  private readonly service = inject(BookService);

  readonly book = input.required<BookFormState>();
  readonly locked = input(false);

  private readonly model = computed(() => this.book().model());

  protected set(changes: Partial<BookForm>) {
    this.book().set(changes);
  }

  /** Primer error del campo, ya tocado. */
  protected error(field: FieldTree<unknown>): string | null {
    const state = field();
    if (!state.touched() || !state.invalid()) return null;
    return state.errors().find((e) => e.message)?.message ?? null;
  }

  /** La opción elegida en un select (`''` es ninguna). */
  protected find(options: Option[], id: string | null | undefined): Option | null {
    return options.find((o) => String(o.id) === id) ?? null;
  }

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

  protected readonly card = 'flex flex-col rounded-md border bg-card';
  protected readonly cardTitle = 'px-4 py-3.5 text-base font-medium';
  protected readonly divider = 'mx-4 h-px shrink-0 bg-border';
}

const withChosen = (options: Option[], chosen: Option | null): Option[] =>
  chosen && !options.some((o) => o.id === chosen.id) ? [chosen, ...options] : options;
