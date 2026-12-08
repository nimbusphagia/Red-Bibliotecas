import { Component, computed, inject, signal } from '@angular/core';
import { submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBookCopy,
  lucideBookPlus,
  lucideLibrary,
  lucideLibraryBig,
  lucideShoppingBag,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import type { Option } from '../../../shared/models';
import { originCrumbs, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { FieldIcon } from '../../../shared/ui/field-icon';
import { WorkingLibrary } from '../working-library';
import type { BookForm, BookListItem, Contributor, Volume } from './book';
import { BookDetails } from './book-details';
import { NewBookDetails } from './new-book-details';
import { BookFields, bookError, bookForm } from './book-fields';
import { BookTags } from './book-tags';
import { BookService } from './book.service';
import { copyEntryForm, REASONS } from './copy-entry-fields';
import type { NewCopies } from './label-dialog';

const STEPS = ['Detalles', 'Clasificación y ejemplares'];

/** Lo que admite SpringLMS en un ingreso. */
const MAX_COPIES = 100;

const contributor = (o: Option): Contributor => ({ id: o.id, name: o.label });
const named = (o: Option | null) => o && { id: o.id, name: o.label };
const volume = (o: Option | null, n: number | null): Volume | null =>
  o && { id: o.id, name: o.label, volume: n };

/** Lo que se lleva escrito, como un libro de la lista, para la ficha. */
const toPreview = (f: BookForm): BookListItem => ({
  id: 0,
  title: f.title,
  description: f.description || null,
  writers: f.writers.map(contributor),
  illustrators: f.illustrators.map(contributor),
  translators: f.translators.map(contributor),
  editors: f.editors.map(contributor),
  publisher: named(f.publisher),
  collection: volume(f.collection, f.collectionVolume),
  series: volume(f.series, f.seriesVolume),
  category: named(f.category),
  subcategory: named(f.subcategory),
  country: f.country || null,
  publicationYear: f.publicationYear,
  pageCount: f.pageCount,
  isbn: f.isbn || null,
  deweyNumber: f.deweyNumber || null,
  tags: f.tags.map((t) => t.label),
  copies: null,
  damagedCopies: 0,
  outdatedLabels: 0,
  shared: false,
  active: true,
});

/**
 * Alta de un libro propio de la institución (`libros/nuevo`), en dos pasos:
 * detalles (con colección y serie) y, después, clasificación, descriptores y
 * cuántos ejemplares registrar. Como la página del libro: donde van los
 * ejemplares, el formulario del paso, con scroll por dentro y «Siguiente»
 * abajo; al lado, la ficha con lo que se lleva escrito. Al guardar crea el
 * libro y va a su página, que pide el tejuelo (con la sugerencia, que sale de
 * un libro guardado) y lo crea con esos ejemplares.
 */
@Component({
  selector: 'app-new-book-page',
  imports: [
    BookDetails,
    NewBookDetails,
    BookFields,
    BookTags,
    FieldIcon,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    NgIcon,
    PageHeader,
    RouterLink,
  ],
  // Como Tejuelos o Salida: la cabecera sobre el fondo de la página y, debajo,
  // separado por una línea, el contenido sobre el fondo de las listas. En fila
  // ocupa el alto que queda y el formulario hace scroll por dentro; apilado, crece.
  host: { class: 'flex flex-1 flex-col gap-5 -mb-6 md:-mb-10 @4xl/main:min-h-0' },
  template: `
    <app-page-header class="pt-2 md:pt-3" title="Registrar Libro" [icon]="headerIcon">
      <!-- En una línea: si no cabe, se corta con «…» y se lee entera en el tooltip. -->
      <p
        pageDescription
        class="mt-1.5 truncate text-sm text-muted-foreground"
        title="Para libros que aún no están en el catálogo. Si ya está en Libros, agrega ejemplares desde su página."
      >
        Para libros que aún no están en el catálogo. Si ya está en
        <a
          routerLink="/libros"
          class="font-medium text-foreground underline-offset-4 hover:underline"
          >Libros</a
        >, agrega ejemplares desde su página.
      </p>
      <!-- Los pasos del alta, a la derecha: lleno el actual y con el borde de color los hechos. -->
      <ol class="ms-auto flex items-center gap-2 text-sm" aria-label="Pasos">
        @for (s of steps; track s) {
          @if (!$first) {
            <li class="h-px w-6 bg-border" aria-hidden="true"></li>
          }
          <li
            class="flex size-7 items-center justify-center rounded-full border font-medium tabular-nums"
            [class]="stepDot($index)"
            [attr.aria-current]="$index === step() ? 'step' : null"
            [attr.aria-label]="$index + 1 + '. ' + s"
            [title]="s"
          >
            {{ $index + 1 }}
          </li>
        }
      </ol>
    </app-page-header>

    <div
      class="-mx-6 flex min-h-0 flex-1 flex-col border-t bg-surface px-6 pt-7 pb-5 md:-mx-10 md:px-10"
    >
      <div [class]="columns">
        <section
          aria-labelledby="step-heading"
          class="flex min-h-0 flex-col overflow-hidden rounded-md border bg-card @4xl/main:order-last"
          [class.@4xl/main:col-span-full]="step() === 0"
        >
          <div class="flex h-11 shrink-0 items-center gap-4 px-4">
            <h2 id="step-heading" class="text-sm font-medium text-muted-foreground">
              {{ steps[step()] }}
            </h2>
          </div>
          <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>

          <form
            id="book-new"
            novalidate
            class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4"
            (submit)="$event.preventDefault(); next()"
          >
            @if (saveError(); as message) {
              <p
                role="alert"
                class="rounded-md border border-destructive/40 px-4 py-3 text-sm text-destructive"
              >
                {{ message }}
              </p>
            }

            @switch (step()) {
              @case (0) {
                <app-book-fields [book]="book" part="details" [showErrors]="attempted()" />
              }
              @case (1) {
                <app-book-fields [book]="book" part="classification" [showErrors]="attempted()" />
                <div class="h-px shrink-0 bg-border" aria-hidden="true"></div>
                <!-- El ingreso de los ejemplares: cuántos, por qué entran y en qué estante van. -->
                <div class="grid gap-5 sm:grid-cols-3">
                  <div hlmField [forceInvalid]="copiesInvalid()">
                    <label hlmFieldLabel for="new-book-copies">
                      <app-field-icon [svg]="copiesIcon" [filled]="copiesValid()" [hue]="19" />
                      Ejemplares a registrar
                      <span class="text-destructive" aria-hidden="true">*</span>
                      <span class="sr-only">(obligatorio)</span>
                    </label>
                    <input
                      hlmInput
                      autocomplete="off"
                      id="new-book-copies"
                      aria-required="true"
                      type="number"
                      inputmode="numeric"
                      min="1"
                      [max]="maxCopies"
                      [forceInvalid]="copiesInvalid()"
                      [value]="copies()"
                      (input)="copies.set($any($event.target).valueAsNumber)"
                    />
                    <hlm-field-error [forceShow]="copiesInvalid()">
                      Ingresa un número entre 1 y {{ maxCopies }}.
                    </hlm-field-error>
                  </div>
                  <div hlmField>
                    <label hlmFieldLabel for="new-book-reason">
                      <app-field-icon [svg]="icons.reason" [filled]="true" [hue]="20" />
                      Motivo de entrada
                    </label>
                    <hlm-native-select
                      class="w-full"
                      selectId="new-book-reason"
                      [value]="entry.reason()"
                      (valueChange)="entry.reason.set($any($event))"
                    >
                      @for (r of reasons; track r.value) {
                        <option
                          hlmNativeSelectOption
                          [value]="r.value"
                          [selected]="r.value === entry.reason()"
                        >
                          {{ r.label }}
                        </option>
                      }
                    </hlm-native-select>
                  </div>
                  <div hlmField [forceInvalid]="!!entry.shelfError()">
                    <label hlmFieldLabel for="new-book-shelf">
                      <app-field-icon
                        [svg]="icons.shelf"
                        [filled]="entry.shelfId() !== undefined"
                        [hue]="21"
                      />
                      Estante
                      <span class="text-destructive" aria-hidden="true">*</span>
                      <span class="sr-only">(obligatorio)</span>
                    </label>
                    <hlm-native-select
                      class="w-full"
                      selectId="new-book-shelf"
                      [forceInvalid]="!!entry.shelfError()"
                      [disabled]="!entry.shelves.hasValue()"
                      [value]="entry.shelfId()?.toString() ?? ''"
                      (valueChange)="entry.shelfId.set(Number($event) || undefined)"
                    >
                      @if (!entry.shelves.hasValue()) {
                        <option hlmNativeSelectOption value="">
                          {{ entry.shelves.error() ? 'No se pudieron cargar' : 'Cargando…' }}
                        </option>
                      }
                      @for (
                        shelf of entry.shelves.hasValue() ? entry.shelves.value() : [];
                        track shelf.id
                      ) {
                        <option
                          hlmNativeSelectOption
                          [value]="shelf.id"
                          [selected]="shelf.id === entry.shelfId()"
                        >
                          {{ shelf.name }}
                        </option>
                      } @empty {
                        @if (entry.shelves.hasValue()) {
                          <option hlmNativeSelectOption value="">Sin estantes</option>
                        }
                      }
                    </hlm-native-select>
                    <hlm-field-error [forceShow]="!!entry.shelfError()">
                      {{ entry.shelfError() }}
                    </hlm-field-error>
                  </div>
                </div>
              }
            }
          </form>

          <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
          <div class="flex shrink-0 items-center gap-2 px-4 py-3">
            @if (step() > 0) {
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="sm"
                [disabled]="saving()"
                (click)="back()"
              >
                Atrás
              </button>
            }
            <div class="ms-auto flex items-center gap-3">
              <p class="text-xs text-muted-foreground">
                <span class="text-destructive" aria-hidden="true">*</span> Obligatorio
              </p>
              <button hlmBtn type="submit" size="sm" form="book-new" [disabled]="saving()">
                {{ saving() ? 'Guardando…' : step() === 1 ? 'Guardar' : 'Siguiente' }}
              </button>
            </div>
          </div>
        </section>

        <!--
        En el segundo paso, a la izquierda del formulario, el resumen de los
        detalles del primero (en el primero, el formulario ocupa todo el ancho).
      -->
        @if (step() === 1) {
          <div class="flex min-h-0 min-w-0 flex-col gap-5 @4xl/main:overflow-y-auto">
            <app-new-book-details part="details" [book]="preview()" [linked]="false" />
          </div>
        }

        <!--
        La ficha con lo que se lleva escrito, sin enlaces para no dejar el alta.
        TEMPORAL: oculta, con el formulario a todo el ancho (quitar «hidden» aquí y
        el col-span-full de la tarjeta del formulario para volver a las dos columnas).
      -->
        <div hidden class="flex min-h-0 min-w-0 flex-col gap-5 @4xl/main:overflow-y-auto">
          <app-book-details [book]="preview()" [linked]="false" />
          <app-book-tags [tags]="preview().tags" />
        </div>

        <!--
        TEMPORAL: la prueba de llenar los detalles desde la ficha, oculta (quitar
        «hidden» para verla, y ocultar la tarjeta del formulario y la ficha de arriba).
        Ocupa todo el ancho; por ahora solo los detalles, en las dos columnas (la
        clasificación, los descriptores, ya en los detalles, y los ejemplares, ocultos).
        Las columnas no crecen con su contenido, para que todo entre a lo ancho.
      -->
        <div
          hidden
          class="grid min-h-0 min-w-0 items-start gap-5 @4xl/main:col-span-full @4xl/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @4xl/main:overflow-y-auto"
        >
          <app-new-book-details
            class="min-w-0 @4xl/main:col-span-full"
            part="details"
            [form]="book"
            [book]="preview()"
            [copies]="copies()"
            [linked]="false"
          />
          <div hidden class="flex min-w-0 flex-col gap-5">
            <app-new-book-details
              hidden
              part="classification"
              [book]="preview()"
              [copies]="copies()"
              [linked]="false"
            />
            <app-book-tags [tags]="preview().tags" />
            <app-new-book-details
              hidden
              part="copies"
              [book]="preview()"
              [copies]="copies()"
              [linked]="false"
            />
          </div>
        </div>
      </div>
    </div>
  `,
})
export class NewBookPage {
  private readonly service = inject(BookService);
  private readonly router = inject(Router);
  protected readonly library = inject(WorkingLibrary);
  private readonly origin = originCrumbs([
    { label: 'Libros', link: '/libros', icon: lucideLibrary },
  ]);

  protected readonly steps = STEPS;
  protected readonly step = signal(0);
  protected readonly book = bookForm(() => undefined, { strict: true });
  protected readonly preview = computed(() => toPreview(this.book.model()));

  /** Cuántos ejemplares registrar al crear el tejuelo: de 1 a 100. */
  protected readonly copies = signal(1);
  protected readonly maxCopies = MAX_COPIES;
  /**
   * Los errores solo se ven tras pulsar «Siguiente» o «Guardar» en el paso;
   * al cambiar de paso vuelven a ocultarse.
   */
  protected readonly attempted = signal(false);
  protected readonly copiesValid = computed(() => {
    const n = this.copies();
    return Number.isInteger(n) && n >= 1 && n <= MAX_COPIES;
  });
  protected readonly copiesInvalid = computed(() => this.attempted() && !this.copiesValid());

  protected readonly headerIcon = lucideBookPlus;
  protected readonly copiesIcon = lucideBookCopy;
  protected readonly icons = { reason: lucideShoppingBag, shelf: lucideLibraryBig };
  /**
   * Por qué entran los ejemplares (compra, de entrada) y en qué estante van (el
   * general, de entrada): el tejuelo los registra así al terminar el alta.
   */
  protected readonly entry = copyEntryForm(() => this.library.current());
  protected readonly reasons = REASONS;
  protected readonly Number = Number;
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  constructor() {
    setBreadcrumbs(() => [...this.origin, { label: 'Registrar libro', icon: lucideBookPlus }]);
  }

  /** El número de cada paso: lleno el actual y con el borde de color los hechos. */
  protected stepDot(i: number) {
    const step = this.step();
    if (i === step) return 'border-primary bg-primary text-primary-foreground';
    return i < step ? 'border-primary text-primary' : 'text-muted-foreground';
  }

  protected back() {
    this.saveError.set(null);
    this.attempted.set(false);
    this.entry.touched.set(false);
    this.step.update((s) => s - 1);
  }

  protected next() {
    if (this.saving()) return;
    this.saveError.set(null);
    this.attempted.set(true);
    if (this.step() === 0) this.toClassification();
    else this.saveBook();
  }

  /** Los detalles se revisan solos: la clasificación se revisa al guardar. */
  private toClassification() {
    const f = this.book.form;
    const fields = [
      f.title,
      f.publisher,
      f.writers,
      f.publicationYear,
      f.pageCount,
      f.collectionVolume,
      f.seriesVolume,
    ];
    if (fields.some((field) => field().invalid())) return;
    this.attempted.set(false);
    this.step.set(1);
  }

  /**
   * Lo crea y va a su página (`state.newCopies`), que pide el tejuelo y lo crea
   * con los ejemplares.
   */
  private saveBook() {
    // Sin biblioteca no hay tejuelo ni ejemplares.
    if (!this.library.current()) {
      this.saveError.set('Elige una biblioteca de trabajo para crear el libro con su tejuelo.');
      return;
    }
    const copiesValid = this.copiesValid();
    // Sin estante no hay ingreso: su error sale debajo del campo.
    this.entry.touched.set(true);
    const shelfId = this.entry.shelfId();
    void submit(this.book.form, async () => {
      if (!copiesValid || shelfId === undefined) return undefined;
      this.saving.set(true);
      try {
        const id = await this.service.create(this.book.model());
        await this.router.navigate(['/libros', id], {
          state: {
            from: this.origin,
            newCopies: {
              copies: this.copies(),
              reason: this.entry.reason(),
              shelfId,
            } satisfies NewCopies,
          },
        });
      } catch (error) {
        this.saveError.set(bookError(error));
      } finally {
        this.saving.set(false);
      }
      return undefined;
    });
  }

  /** Como en la página del libro: el formulario donde van los ejemplares, más ancho. */
  protected readonly columns =
    'grid gap-5 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:grid-cols-[31rem_minmax(0,1fr)] @4xl/main:grid-rows-[minmax(0,1fr)]';
}
