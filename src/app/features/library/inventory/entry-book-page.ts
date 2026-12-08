import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  lucideBookCopy,
  lucideBookPlus,
  lucideClipboardClock,
  lucideLibraryBig,
  lucidePackagePlus,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { FieldIcon } from '../../../shared/ui/field-icon';
import { WorkingLibrary } from '../working-library';
import type { LabelPattern } from '../books/book';
import { BookFields, bookForm } from '../books/book-fields';
import { copyEntryForm } from '../books/copy-entry-fields';
import { LabelPatternFields, labelPatternForm } from '../books/label-pattern-fields';
import { LabelText } from '../books/label-text';
import { NewBookDetails } from '../books/new-book-details';
import { toPreview } from '../books/new-book-page';
import { EntryDraft, labelText, suggestedPattern } from './entry-draft';

const STEPS = ['Detalles', 'Clasificación y ejemplares', 'Tejuelo'];

/** Lo que admite SpringLMS en un ingreso. */
const MAX_COPIES = 100;

/**
 * Registrar un libro para la entrada (`inventario/entrada/nuevo`): una copia de Registrar libro
 * con un tercer paso para elegir el patrón de tejuelo. El motivo es el de toda la entrada, así
 * que aquí solo se eligen cuántos ejemplares y en qué estante. Al terminar, el libro pasa a la
 * entrada en curso (`EntryDraft`) y vuelve a `inventario/entrada`.
 *
 * Temporal: no se guarda en SpringLMS y el tejuelo se sugiere aquí con los datos del libro.
 */
@Component({
  selector: 'app-entry-book-page',
  imports: [
    NewBookDetails,
    BookFields,
    FieldIcon,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    LabelPatternFields,
    LabelText,
    PageHeader,
  ],
  // Como Registrar libro: la cabecera sobre el fondo de la página y, debajo, el formulario del
  // paso con scroll por dentro.
  host: { class: 'flex flex-1 flex-col gap-5 -mb-6 md:-mb-10 @4xl/main:min-h-0' },
  template: `
    <app-page-header class="pt-2 md:pt-3" title="Registrar Libro" [icon]="headerIcon">
      <p pageDescription class="mt-1.5 truncate text-sm text-muted-foreground">
        Al terminar, el libro se suma a la entrada con sus ejemplares y su tejuelo.
      </p>
      <!-- Los pasos, a la derecha: lleno el actual y con el borde de color los hechos. -->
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
            id="entry-book"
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
                <!-- Cuántos entran y en qué estante van; el motivo es el de la entrada. -->
                <div class="grid gap-5 sm:grid-cols-2">
                  <div hlmField [forceInvalid]="copiesInvalid()">
                    <label hlmFieldLabel for="entry-book-copies">
                      <app-field-icon [svg]="icons.copies" [filled]="copiesValid()" [hue]="19" />
                      Ejemplares a registrar
                      <span class="text-destructive" aria-hidden="true">*</span>
                      <span class="sr-only">(obligatorio)</span>
                    </label>
                    <input
                      hlmInput
                      autocomplete="off"
                      id="entry-book-copies"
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
                  <div hlmField [forceInvalid]="!!entry.shelfError()">
                    <label hlmFieldLabel for="entry-book-shelf">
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
                      selectId="entry-book-shelf"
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
              @case (2) {
                @if (pattern(); as p) {
                  <p class="text-sm text-muted-foreground">
                    Tejuelo sugerido:
                    @if (labelPreview()) {
                      <app-label-text class="text-foreground" [text]="labelPreview()" />
                    } @else {
                      <span>—</span>
                    }
                  </p>
                  <app-label-pattern-fields
                    idPrefix="entry-book-label"
                    creating
                    [pattern]="p"
                    [form]="label"
                    [libraryName]="library.current()?.name ?? ''"
                  />
                }
              }
            }
          </form>

          <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
          <div class="flex shrink-0 items-center gap-2 px-4 py-3">
            @if (step() > 0) {
              <button hlmBtn type="button" variant="outline" size="sm" (click)="back()">
                Atrás
              </button>
            } @else {
              <button hlmBtn type="button" variant="outline" size="sm" (click)="cancel()">
                Cancelar
              </button>
            }
            <div class="ms-auto flex items-center gap-3">
              <p class="text-xs text-muted-foreground">
                <span class="text-destructive" aria-hidden="true">*</span> Obligatorio
              </p>
              <button hlmBtn type="submit" size="sm" form="entry-book">
                {{ step() === steps.length - 1 ? 'Agregar a la entrada' : 'Siguiente' }}
              </button>
            </div>
          </div>
        </section>

        <!-- Desde el segundo paso, a la izquierda del formulario, el resumen de los detalles. -->
        @if (step() > 0) {
          <div class="flex min-h-0 min-w-0 flex-col gap-5 @4xl/main:overflow-y-auto">
            <app-new-book-details [book]="preview()" [linked]="false" />
          </div>
        }
      </div>
    </div>
  `,
})
export class EntryBookPage {
  private readonly router = inject(Router);
  private readonly draft = inject(EntryDraft);
  protected readonly library = inject(WorkingLibrary);

  protected readonly steps = STEPS;
  protected readonly step = signal(0);
  protected readonly book = bookForm(() => undefined, { strict: true });
  protected readonly preview = computed(() => toPreview(this.book.model()));

  /** Cuántos ejemplares entran: de 1 a 100. */
  protected readonly copies = signal(1);
  protected readonly maxCopies = MAX_COPIES;
  /** Los errores solo se ven tras pulsar «Siguiente»; al cambiar de paso vuelven a ocultarse. */
  protected readonly attempted = signal(false);
  protected readonly copiesValid = computed(() => {
    const n = this.copies();
    return Number.isInteger(n) && n >= 1 && n <= MAX_COPIES;
  });
  protected readonly copiesInvalid = computed(() => this.attempted() && !this.copiesValid());
  /** El estante (el general, de entrada); el motivo no se usa: es el de la entrada. */
  protected readonly entry = copyEntryForm(() => this.library.current());

  /** El patrón sugerido, al llegar al tercer paso, con los datos de los dos primeros. */
  protected readonly pattern = signal<LabelPattern | undefined>(undefined);
  protected readonly label = labelPatternForm(() => this.pattern());
  protected readonly labelPreview = computed(() => labelText(this.label.values()));

  protected readonly headerIcon = lucideBookPlus;
  protected readonly icons = { copies: lucideBookCopy, shelf: lucideLibraryBig };
  protected readonly Number = Number;
  protected readonly saveError = signal<string | null>(null);

  constructor() {
    this.label.create.set(true);
    setBreadcrumbs(() => [
      { label: 'Movimientos', link: '/inventario', icon: lucideClipboardClock },
      { label: 'Entrada', link: '/inventario/entrada', icon: lucidePackagePlus },
      { label: 'Registrar libro', icon: lucideBookPlus },
    ]);
  }

  /** El número de cada paso: lleno el actual y con el borde de color los hechos. */
  protected stepDot(i: number) {
    const step = this.step();
    if (i === step) return 'border-primary bg-primary text-primary-foreground';
    return i < step ? 'border-primary text-primary' : 'text-muted-foreground';
  }

  protected cancel() {
    void this.router.navigate(['/inventario/entrada']);
  }

  protected back() {
    this.saveError.set(null);
    this.attempted.set(false);
    this.entry.touched.set(false);
    this.step.update((s) => s - 1);
  }

  protected next() {
    this.saveError.set(null);
    this.attempted.set(true);
    if (this.step() === 0) this.toClassification();
    else if (this.step() === 1) this.toLabel();
    else this.addToEntry();
  }

  /** Los detalles se revisan solos. */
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

  /** La clasificación, los ejemplares y el estante; luego, el patrón con esos datos. */
  private toLabel() {
    const f = this.book.form;
    this.entry.touched.set(true);
    const fields = [f.category, f.subcategory, f.deweyNumber, f.isbn, f.tags];
    if (fields.some((field) => field().invalid())) return;
    if (!this.copiesValid() || this.entry.shelfId() === undefined) return;
    this.pattern.set(suggestedPattern(this.book.model()));
    this.attempted.set(false);
    this.step.set(2);
  }

  /** Lo suma a la entrada en curso y vuelve a ella. */
  private addToEntry() {
    const shelfId = this.entry.shelfId();
    if (!this.labelPreview() || shelfId === undefined) {
      this.saveError.set('Elige al menos una parte del tejuelo.');
      return;
    }
    const shelves = this.entry.shelves.hasValue() ? this.entry.shelves.value() : [];
    this.draft.add({
      book: this.book.model(),
      copies: this.copies(),
      shelfId,
      shelfName: shelves.find((s) => s.id === shelfId)?.name ?? '',
      label: this.label.values(),
    });
    void this.router.navigate(['/inventario/entrada']);
  }

  /** Como en Registrar libro: el formulario, más ancho, y a su lado el resumen. */
  protected readonly columns =
    'grid gap-5 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:grid-cols-[31rem_minmax(0,1fr)] @4xl/main:grid-rows-[minmax(0,1fr)]';
}
