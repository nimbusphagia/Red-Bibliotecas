import { Component, computed, inject, signal } from '@angular/core';
import { submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideBookCopy, lucideLibrary } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import type { Option } from '../../../shared/models';
import { originCrumbs, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { WorkingLibrary } from '../working-library';
import type { BookForm, BookListItem, Contributor, Volume } from './book';
import { BookDetails } from './book-details';
import { BookFields, bookError, bookForm } from './book-fields';
import { BookTags } from './book-tags';
import { BookService } from './book.service';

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
 * detalles y, después, clasificación (con colección y serie), descriptores y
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
    BookFields,
    BookTags,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    NgIcon,
    PageHeader,
    RouterLink,
  ],
  // Como la página del libro: en fila ocupa el alto que queda y el formulario
  // hace scroll por dentro; apilado, la página crece.
  host: {
    class:
      'flex flex-1 flex-col gap-5 bg-surface -mx-6 -mt-2 -mb-6 px-6 py-5 md:-mx-10 md:-mt-3 md:-mb-10 md:px-10 @4xl/main:min-h-0',
  },
  template: `
    @let bookTitle = book.model().title.trim();
    <header class="flex flex-col gap-3">
      <app-page-header
        class="[&_h1]:text-xl"
        [title]="bookTitle ? 'Registrar Libro: &quot;' + bookTitle + '&quot;' : 'Registrar Libro'"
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
              <div class="h-px shrink-0 bg-border" aria-hidden="true"></div>
              <div hlmField [forceInvalid]="copiesInvalid()">
                <label hlmFieldLabel for="new-book-copies">
                  <ng-icon [svg]="copiesIcon" class="text-muted-foreground" aria-hidden="true" />
                  Ejemplares a registrar
                </label>
                <input
                  hlmInput
                  id="new-book-copies"
                  type="number"
                  inputmode="numeric"
                  min="1"
                  [max]="maxCopies"
                  [forceInvalid]="copiesInvalid()"
                  [value]="copies()"
                  (input)="copies.set($any($event.target).valueAsNumber)"
                  (blur)="copiesTouched.set(true)"
                />
                <hlm-field-error [forceShow]="copiesInvalid()">
                  Ingresa un número entre 1 y {{ maxCopies }}.
                </hlm-field-error>
              </div>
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
              {{ saving() ? 'Guardando…' : step() === 1 ? 'Guardar' : 'Siguiente' }}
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

  /** Cuántos ejemplares registrar al crear el tejuelo: de 1 a 100. */
  protected readonly copies = signal(1);
  protected readonly maxCopies = MAX_COPIES;
  /** El error sale al salir del campo o al intentar guardar. */
  protected readonly copiesTouched = signal(false);
  private readonly copiesValid = computed(() => {
    const n = this.copies();
    return Number.isInteger(n) && n >= 1 && n <= MAX_COPIES;
  });
  protected readonly copiesInvalid = computed(() => this.copiesTouched() && !this.copiesValid());

  protected readonly copiesIcon = lucideBookCopy;
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  constructor() {
    setBreadcrumbs(() => [...this.origin, { label: 'Registrar libro' }]);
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
    if (this.step() === 0) this.toClassification();
    else this.saveBook();
  }

  /** Los detalles se revisan solos: la clasificación se revisa al guardar. */
  private toClassification() {
    const f = this.book.form;
    const fields = [f.title, f.publicationYear, f.pageCount];
    fields.forEach((field) => field().markAsTouched());
    if (fields.some((field) => field().invalid())) return;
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
    this.copiesTouched.set(true);
    const copiesValid = this.copiesValid();
    void submit(this.book.form, async () => {
      if (!copiesValid) return undefined;
      this.saving.set(true);
      try {
        const id = await this.service.create(this.book.model());
        await this.router.navigate(['/libros', id], {
          state: { from: this.origin, newCopies: this.copies() },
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
