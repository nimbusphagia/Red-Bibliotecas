import { Component, computed, inject, resource, signal } from '@angular/core';
import { submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { lucideLibrary } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import type { Option } from '../../../shared/models';
import { originCrumbs, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { WorkingLibrary } from '../working-library';
import type { BookForm, BookListItem, Contributor, Volume } from './book';
import { BookDetails } from './book-details';
import { BookFields, bookError, bookForm } from './book-fields';
import { BookTags } from './book-tags';
import { BookService } from './book.service';
import { CopyEntryFields, copyEntryForm } from './copy-entry-fields';
import { labelError } from './label-pattern';
import { LabelPatternFields, labelPatternForm } from './label-pattern-fields';

const STEPS = ['Detalles', 'Clasificación y descriptores', 'Tejuelo y ejemplares'];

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
 * Alta de un libro propio de la institución (`libros/nuevo`), en tres pasos:
 * detalles, clasificación con descriptores y, por último, el patrón de tejuelo
 * con sus primeros ejemplares (al menos uno), que se crean juntos. Como la página
 * del libro: donde van los ejemplares, el formulario del paso, con scroll por
 * dentro y «Siguiente» abajo; al lado, la ficha con lo que se lleva escrito.
 * El libro se crea al pasar al tejuelo, porque su sugerencia (con los códigos
 * Málaga) sale de un libro guardado; si se vuelve atrás, se actualiza. Al
 * terminar va a la página del libro. El último paso no se puede saltar: el
 * libro no se da por creado sin tejuelo (que llega lleno con la sugerencia).
 */
@Component({
  selector: 'app-new-book-page',
  imports: [
    BookDetails,
    BookFields,
    BookTags,
    CopyEntryFields,
    HlmButtonImports,
    HlmSkeletonImports,
    LabelPatternFields,
    PageHeader,
    RetryAlert,
    RouterLink,
  ],
  // Como la página del libro: en fila ocupa el alto que queda y el formulario
  // hace scroll por dentro; apilado, la página crece.
  host: {
    class:
      'flex flex-1 flex-col gap-5 bg-surface -mx-6 -mt-2 -mb-6 px-6 py-5 md:-mx-10 md:-mt-3 md:-mb-10 md:px-10 @4xl/main:min-h-0',
  },
  template: `
    <header class="flex flex-col gap-3">
      <app-page-header
        class="[&_h1]:text-xl"
        title="Nuevo libro"
        [description]="book.model().title"
      />
    </header>

    <div [class]="columns">
      <section
        aria-labelledby="step-heading"
        class="flex min-h-0 flex-col overflow-hidden rounded-md border bg-card @4xl/main:order-last"
      >
        <div class="flex h-11 shrink-0 items-center justify-between gap-4 px-4">
          <h2 id="step-heading" class="text-sm font-medium text-muted-foreground">
            {{ steps[step()] }}
          </h2>
          <ol class="flex items-center gap-1.5 text-xs" aria-label="Pasos">
            @for (s of steps; track s) {
              <li
                class="flex size-5 items-center justify-center rounded-full border tabular-nums"
                [class]="stepDot($index)"
                [attr.aria-current]="$index === step() ? 'step' : null"
                [attr.aria-label]="$index + 1 + '. ' + s"
                [title]="s"
              >
                {{ $index + 1 }}
              </li>
            }
          </ol>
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
              <app-book-fields [book]="book" part="details" />
            }
            @case (1) {
              <app-book-fields [book]="book" part="classification" />
            }
            @case (2) {
              @if (!library.current()) {
                <p class="text-sm text-muted-foreground">
                  Elige una biblioteca de trabajo para crear el tejuelo y los ejemplares del libro.
                </p>
              } @else {
                <section class="flex flex-col gap-4" aria-labelledby="new-label-heading">
                  <h3 id="new-label-heading" class="text-sm font-medium">Patrón de tejuelo</h3>
                  @if (label.error()) {
                    <app-retry-alert
                      message="No se pudo cargar el tejuelo"
                      (retry)="label.reload()"
                    />
                  } @else if (label.value(); as l) {
                    <app-label-pattern-fields
                      idPrefix="new-label"
                      creating
                      [pattern]="l"
                      [form]="labelForm"
                      [libraryName]="library.current()?.name ?? ''"
                    />
                  } @else {
                    <div
                      role="status"
                      aria-label="Cargando tejuelo"
                      class="grid gap-5 sm:grid-cols-2"
                    >
                      <div hlmSkeleton class="h-9"></div>
                      <div hlmSkeleton class="h-9"></div>
                    </div>
                  }
                </section>
                <div class="h-px shrink-0 bg-border" aria-hidden="true"></div>
                <section class="flex flex-col gap-4" aria-labelledby="new-copies-heading">
                  <h3 id="new-copies-heading" class="text-sm font-medium">Ejemplares</h3>
                  <app-copy-entry-fields idPrefix="new-copies" [form]="copies" />
                </section>
              }
            }
          }
        </form>

        <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
        <div class="flex shrink-0 items-center gap-2 px-4 py-3">
          @if (step() === 0) {
            <a hlmBtn variant="outline" size="sm" routerLink="/libros">Cancelar</a>
          } @else {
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
          <div class="ms-auto flex items-center gap-2">
            <button hlmBtn type="submit" size="sm" form="book-new" [disabled]="saving()">
              {{ saving() ? 'Guardando…' : step() === 2 ? 'Guardar' : 'Siguiente' }}
            </button>
          </div>
        </div>
      </section>

      <!-- La ficha con lo que se lleva escrito, sin enlaces para no dejar el alta. -->
      <div class="flex min-h-0 min-w-0 flex-col gap-5 @4xl/main:overflow-y-auto">
        <app-book-details [book]="preview()" [linked]="false" />
        <app-book-tags [tags]="preview().tags" />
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
  protected readonly book = bookForm(() => undefined);
  protected readonly preview = computed(() => toPreview(this.book.model()));
  /** El del libro, una vez creado (al pasar al tejuelo). */
  private readonly bookId = signal<number | undefined>(undefined);

  protected readonly label = resource({
    params: () => {
      const id = this.bookId();
      const library = this.library.current();
      return id && library ? { id, library } : undefined;
    },
    loader: ({ params }) => this.service.labelPattern(params.id, params.library),
  });
  protected readonly labelForm = labelPatternForm(() =>
    this.label.hasValue() ? this.label.value() : undefined,
  );
  protected readonly copies = copyEntryForm(() => this.library.current());

  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  constructor() {
    setBreadcrumbs(() => [...this.origin, { label: 'Nuevo' }]);
    // En el alta, el tejuelo se crea con el libro, sin preguntar.
    this.labelForm.create.set(true);
  }

  /** El número de cada paso: lleno el actual y con el borde de color los hechos. */
  protected stepDot(i: number) {
    const step = this.step();
    if (i === step) return 'border-primary bg-primary text-primary-foreground';
    return i < step ? 'border-primary text-primary' : 'text-muted-foreground';
  }

  protected back() {
    this.saveError.set(null);
    this.step.update((s) => s - 1);
  }

  protected next() {
    if (this.saving()) return;
    this.saveError.set(null);
    const step = this.step();
    if (step === 0) this.toClassification();
    else if (step === 1) this.saveBook();
    else void this.saveCopies();
  }

  /** Los detalles se revisan solos: la clasificación se revisa al guardar. */
  private toClassification() {
    const f = this.book.form;
    const fields = [f.title, f.collectionVolume, f.seriesVolume, f.publicationYear, f.pageCount];
    fields.forEach((field) => field().markAsTouched());
    if (fields.some((field) => field().invalid())) return;
    this.step.set(1);
  }

  /** Lo crea o, si ya se creó y se volvió atrás, lo actualiza; y pasa al tejuelo. */
  private saveBook() {
    // Sin biblioteca no hay tejuelo, y el libro no se crea sin él.
    if (!this.library.current()) {
      this.saveError.set('Elige una biblioteca de trabajo para crear el libro con su tejuelo.');
      return;
    }
    void submit(this.book.form, async () => {
      this.saving.set(true);
      try {
        const id = this.bookId();
        if (id === undefined) {
          this.bookId.set(await this.service.create(this.book.model()));
        } else {
          await this.service.update(id, this.book.model());
          // Con otros datos, otra sugerencia.
          this.label.reload();
        }
        this.step.set(2);
      } catch (error) {
        this.saveError.set(bookError(error));
      } finally {
        this.saving.set(false);
      }
      return undefined;
    });
  }

  /**
   * Da de alta los ejemplares y, con ellos, el patrón de tejuelo con las partes
   * elegidas (SpringLMS lo crea con el primer ingreso).
   */
  private async saveCopies() {
    const id = this.bookId();
    const library = this.library.current();
    // Sin el patrón cargado no se guarda: el libro no queda sin tejuelo.
    if (id === undefined || !library || !this.label.hasValue()) return;
    const entry = this.copies.submit();
    if (!this.labelForm.submit() || !entry) return;
    const parts =
      this.labelForm.action() === 'create' ? this.labelForm.request('create').parts : {};
    this.saving.set(true);
    try {
      await this.service.addCopies(id, entry, library, parts);
      await this.router.navigate(['/libros', id], { state: { from: this.origin } });
    } catch (error) {
      this.saveError.set('Se creó el libro, pero no sus ejemplares: ' + labelError(error));
    } finally {
      this.saving.set(false);
    }
  }

  /** Como en la página del libro: el formulario donde van los ejemplares, más ancho. */
  protected readonly columns =
    'grid gap-5 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:grid-cols-[31rem_minmax(0,1fr)] @4xl/main:grid-rows-[minmax(0,1fr)]';
}
