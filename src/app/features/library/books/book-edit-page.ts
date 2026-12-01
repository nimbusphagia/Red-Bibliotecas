import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  disabled,
  form,
  FormField,
  max,
  maxLength,
  min,
  pattern,
  required,
  submit,
  type FieldTree,
} from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideBook, lucideCircleAlert, lucideLibraryBig, lucidePencil } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { Session } from '../../../core/auth/session';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { OptionList } from '../../../shared/forms/option-list';
import { OptionSearch } from '../../../shared/forms/option-search';
import type { Option } from '../../../shared/models';
import { WorkingLibrary } from '../working-library';
import type { BookForm, LabelPart } from './book';
import { BookService } from './book.service';
import {
  formParts,
  labelError,
  labelParts,
  type LabelValues,
  PART_LABEL,
  problem,
  same,
  valuesOf,
} from './label-pattern';
import { LabelText } from './label-text';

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

const bookError = (error: unknown) => {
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
 * Edición de un libro (`libros/:id/editar`): detalles, clasificación,
 * descriptores y su patrón de tejuelo en la biblioteca de trabajo. Los datos
 * del libro solo se pueden cambiar si es de la institución (no del catálogo
 * compartido); el tejuelo, siempre. Guarda primero el libro y después el
 * tejuelo, y vuelve a la página del libro.
 */
@Component({
  selector: 'app-book-edit-page',
  imports: [
    FormField,
    HlmButtonImports,
    HlmEmptyImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmTextareaImports,
    LabelText,
    NgIcon,
    OptionList,
    OptionSearch,
    PageHeader,
    RouterLink,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header title="Editar libro" [description]="data.value()?.form?.title">
      <div class="ms-auto flex items-center gap-2">
        <a hlmBtn variant="outline" size="sm" [routerLink]="bookLink()">Cancelar</a>
        <button
          hlmBtn
          type="submit"
          size="sm"
          form="book-edit"
          [disabled]="!data.hasValue() || saving() || !changed()"
        >
          {{ saving() ? 'Guardando…' : 'Guardar' }}
        </button>
      </div>
    </app-page-header>

    @if (saveError(); as message) {
      <p
        role="alert"
        class="rounded-md border border-destructive/40 px-4 py-3 text-sm text-destructive"
      >
        {{ message }}
      </p>
    }

    @if (data.error()) {
      <div hlmEmpty role="alert" class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.error" /></div>
          <div hlmEmptyTitle>No se pudo cargar el libro</div>
        </div>
        <div hlmEmptyContent>
          <button hlmBtn type="button" variant="outline" (click)="data.reload()">Reintentar</button>
        </div>
      </div>
    } @else if (data.hasValue()) {
      @let f = model();
      @let locked = shared();
      <form id="book-edit" novalidate [class]="columns" (submit)="$event.preventDefault(); save()">
        <div class="flex flex-col gap-8">
          <section [class]="card" aria-labelledby="edit-details">
            <h2 id="edit-details" [class]="cardTitle">Detalles</h2>
            <div [class]="divider" aria-hidden="true"></div>
            @if (locked) {
              <p class="px-4 pt-4 text-sm text-muted-foreground">
                Es un libro del catálogo compartido: sus datos no se pueden cambiar desde la
                institución, solo su tejuelo.
              </p>
            }
            <fieldset hlmFieldGroup class="gap-5 p-4" [disabled]="locked">
              <div hlmField [forceInvalid]="!!error(form.title)">
                <label hlmFieldLabel for="edit-title">Título</label>
                <input hlmInput id="edit-title" [formField]="form.title" />
                <hlm-field-error [forceShow]="!!error(form.title)">
                  {{ error(form.title) }}
                </hlm-field-error>
              </div>
              <div hlmField>
                <label hlmFieldLabel for="edit-description">Descripción</label>
                <textarea
                  hlmTextarea
                  id="edit-description"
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
                  <label hlmFieldLabel for="edit-collection">Colección</label>
                  <hlm-native-select
                    class="w-full"
                    selectId="edit-collection"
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
                  <label hlmFieldLabel for="edit-collection-volume">Volumen</label>
                  <input
                    hlmInput
                    id="edit-collection-volume"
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
                  (valueChange)="
                    set({ series: $event, seriesVolume: $event ? f.seriesVolume : null })
                  "
                  [fetchOptions]="searchSeries()"
                  [disabled]="locked || !f.writers.length"
                />
                <div hlmField [forceInvalid]="!!error(form.seriesVolume)">
                  <label hlmFieldLabel for="edit-series-volume">Volumen</label>
                  <input
                    hlmInput
                    id="edit-series-volume"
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
                  <label hlmFieldLabel for="edit-year">Año</label>
                  <input hlmInput id="edit-year" type="number" [formField]="form.publicationYear" />
                  <hlm-field-error [forceShow]="!!error(form.publicationYear)">
                    {{ error(form.publicationYear) }}
                  </hlm-field-error>
                </div>
                <div hlmField [forceInvalid]="!!error(form.country)">
                  <label hlmFieldLabel for="edit-country">País</label>
                  <input
                    hlmInput
                    id="edit-country"
                    placeholder="AR"
                    class="uppercase"
                    [formField]="form.country"
                  />
                  <hlm-field-error [forceShow]="!!error(form.country)">
                    {{ error(form.country) }}
                  </hlm-field-error>
                </div>
                <div hlmField [forceInvalid]="!!error(form.pageCount)">
                  <label hlmFieldLabel for="edit-pages">Páginas</label>
                  <input hlmInput id="edit-pages" type="number" [formField]="form.pageCount" />
                  <hlm-field-error [forceShow]="!!error(form.pageCount)">
                    {{ error(form.pageCount) }}
                  </hlm-field-error>
                </div>
              </div>
            </fieldset>
          </section>
        </div>

        <div class="flex flex-col gap-8">
          <section [class]="card" aria-labelledby="edit-classification">
            <h2 id="edit-classification" [class]="cardTitle">Clasificación</h2>
            <div [class]="divider" aria-hidden="true"></div>
            <fieldset hlmFieldGroup class="gap-5 p-4" [disabled]="locked">
              <div class="grid gap-5 sm:grid-cols-2">
                <div hlmField>
                  <label hlmFieldLabel for="edit-category">Categoría</label>
                  <hlm-native-select
                    class="w-full"
                    selectId="edit-category"
                    [disabled]="locked"
                    [value]="f.category?.id?.toString() ?? ''"
                    (valueChange)="
                      set({ category: find(categoryOptions(), $event), subcategory: null })
                    "
                  >
                    <option hlmNativeSelectOption value="">Ninguna</option>
                    @for (o of categoryOptions(); track o.id) {
                      <option
                        hlmNativeSelectOption
                        [value]="o.id"
                        [selected]="o.id === f.category?.id"
                      >
                        {{ o.label }}
                      </option>
                    }
                  </hlm-native-select>
                </div>
                <div hlmField>
                  <label hlmFieldLabel for="edit-subcategory">Subcategoría</label>
                  <hlm-native-select
                    class="w-full"
                    selectId="edit-subcategory"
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
                  <label hlmFieldLabel for="edit-dewey">Dewey</label>
                  <input
                    hlmInput
                    id="edit-dewey"
                    placeholder="863.64"
                    [formField]="form.deweyNumber"
                  />
                  <hlm-field-error [forceShow]="!!error(form.deweyNumber)">
                    {{ error(form.deweyNumber) }}
                  </hlm-field-error>
                </div>
                <div hlmField [forceInvalid]="!!error(form.isbn)">
                  <label hlmFieldLabel for="edit-isbn">ISBN</label>
                  <input hlmInput id="edit-isbn" [formField]="form.isbn" />
                  <hlm-field-error [forceShow]="!!error(form.isbn)">
                    {{ error(form.isbn) }}
                  </hlm-field-error>
                </div>
              </div>
            </fieldset>
          </section>

          <section [class]="card" aria-labelledby="edit-tags">
            <h2 id="edit-tags" [class]="cardTitle">Descriptores</h2>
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

          <section [class]="card" aria-labelledby="edit-label">
            <div class="flex items-center justify-between gap-4 px-4 py-3.5">
              <h2 id="edit-label" class="text-base font-medium">Patrón de tejuelo</h2>
              @if (label.value(); as l) {
                <span class="text-sm text-muted-foreground">
                  <span class="sr-only"
                    >{{ l.existing ? 'Tejuelo actual' : 'Tejuelo sugerido' }}:</span
                  >
                  <app-label-text [text]="l.text" />
                </span>
              }
            </div>
            <div [class]="divider" aria-hidden="true"></div>
            @if (label.error()) {
              <div role="alert" class="flex items-center gap-3 p-4 text-sm text-muted-foreground">
                No se pudo cargar el tejuelo
                <button hlmBtn type="button" variant="outline" size="sm" (click)="label.reload()">
                  Reintentar
                </button>
              </div>
            } @else if (label.value(); as l) {
              <div class="flex flex-col gap-5 p-4">
                @if (!l.existing) {
                  <label class="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      class="size-4 accent-primary"
                      [checked]="createLabel()"
                      (change)="createLabel.set($any($event.target).checked)"
                    />
                    El libro aún no tiene tejuelo en {{ libraryName() }}: crearlo al guardar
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
                    @let id = 'edit-label-' + p.part;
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
                          [disabled]="
                            !p.derived.length || (l.existing ? !librarian() : !createLabel())
                          "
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
                    <label hlmFieldLabel for="edit-label-reason">Motivo del cambio</label>
                    <input
                      hlmInput
                      id="edit-label-reason"
                      [forceInvalid]="reasonMissing()"
                      [value]="labelReason()"
                      (input)="labelReason.set($any($event.target).value)"
                    />
                    <hlm-field-error [forceShow]="reasonMissing()">
                      Indica por qué cambia el tejuelo.
                    </hlm-field-error>
                  </div>
                }
              </div>
            } @else {
              <div
                role="status"
                aria-label="Cargando tejuelo"
                class="grid gap-5 p-4 sm:grid-cols-2"
              >
                <div hlmSkeleton class="h-9"></div>
                <div hlmSkeleton class="h-9"></div>
              </div>
            }
          </section>
        </div>
      </form>
    } @else {
      <div role="status" aria-label="Cargando" [class]="columns">
        <div hlmSkeleton class="h-[36rem]"></div>
        <div class="flex flex-col gap-8">
          <div hlmSkeleton class="h-48"></div>
          <div hlmSkeleton class="h-32"></div>
          <div hlmSkeleton class="h-48"></div>
        </div>
      </div>
    }
  `,
})
export class BookEditPage {
  private readonly service = inject(BookService);
  private readonly library = inject(WorkingLibrary);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);

  private readonly id = computed(() => {
    const id = Number(this.params()?.get('id'));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  });
  protected readonly bookLink = computed(() => ['/libros', this.id()]);

  protected readonly data = resource({
    params: () => this.id(),
    loader: ({ params }) => this.service.editable(params),
  });
  protected readonly shared = computed(() => this.data.value()?.shared ?? false);

  // Formulario

  protected readonly model = linkedSignal(() => this.data.value()?.form ?? EMPTY);
  protected readonly form = form(this.model, (f) => {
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
  private readonly bookChanged = computed(
    () => this.data.hasValue() && !same(this.model(), this.data.value().form),
  );

  protected set(changes: Partial<BookForm>) {
    this.model.update((m) => ({ ...m, ...changes }));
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

  // Tejuelo

  protected readonly label = resource({
    params: () => {
      const id = this.id();
      const library = this.library.current();
      return id && library ? { id, library } : undefined;
    },
    loader: ({ params }) => this.service.labelPattern(params.id, params.library),
  });
  protected readonly libraryName = computed(() => this.library.current()?.name);
  protected readonly librarian = computed(() => this.session.account()?.role === 'LIBRARIAN');
  protected readonly partLabel = PART_LABEL;
  protected readonly formParts = formParts;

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
  private readonly labelAction = computed<'create' | 'customize' | null>(() => {
    const pattern = this.label.value();
    if (!pattern) return null;
    if (!pattern.existing) return this.createLabel() ? 'create' : null;
    return this.labelChanged() ? 'customize' : null;
  });

  protected setPart(part: LabelPart, value: string) {
    this.labelValues.update((v) => ({ ...v, [part]: value }));
  }

  // Guardar

  protected readonly changed = computed(() => this.bookChanged() || this.labelAction() !== null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Libros', link: '/libros', icon: lucideLibraryBig },
      {
        label: this.data.value()?.form.title ?? 'Libro',
        link: `/libros/${this.id()}`,
        icon: lucideBook,
      },
      { label: 'Editar', icon: lucidePencil },
    ]);
  }

  protected save() {
    this.triedSave.set(true);
    if (this.saving() || this.reasonMissing()) return;
    void submit(this.form, async () => {
      const id = this.id();
      const library = this.library.current();
      if (id === undefined) return undefined;
      this.saving.set(true);
      this.saveError.set(null);
      try {
        if (!this.shared() && this.bookChanged()) {
          try {
            await this.service.update(id, this.model());
          } catch (error) {
            this.saveError.set(bookError(error));
            return undefined;
          }
        }
        const action = this.labelAction();
        if (action && library) {
          try {
            await this.service.saveLabel(
              id,
              library,
              this.labelParts(action),
              action === 'customize' ? this.labelReason().trim() : null,
            );
          } catch (error) {
            // Lo del libro ya quedó guardado (si había cambios).
            const prefix =
              !this.shared() && this.bookChanged()
                ? 'Se guardó el libro, pero no el tejuelo: '
                : 'No se pudo guardar el tejuelo: ';
            this.saveError.set(prefix + labelError(error));
            return undefined;
          }
        }
        await this.router.navigate(['/libros', id]);
      } finally {
        this.saving.set(false);
      }
      return undefined;
    });
  }

  private labelParts(action: 'create' | 'customize'): LabelValues {
    return labelParts(action, this.labelValues(), valuesOf(this.label.value()));
  }

  protected readonly columns =
    'grid items-start gap-8 @4xl/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]';
  protected readonly card = 'flex flex-col rounded-md border bg-card';
  protected readonly cardTitle = 'px-4 py-3.5 text-base font-medium';
  protected readonly divider = 'mx-4 h-px shrink-0 bg-border';
  protected readonly icons = { error: lucideCircleAlert };
}

const withChosen = (options: Option[], chosen: Option | null): Option[] =>
  chosen && !options.some((o) => o.id === chosen.id) ? [chosen, ...options] : options;
