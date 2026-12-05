import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, resource, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBook,
  lucideChevronUp,
  lucidePencil,
  lucideLibrary,
  lucideNotebookPen,
  lucidePlus,
  lucideSearchX,
  lucideTag,
  lucideWrench,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { EmptyState, ErrorState } from '../../../shared/ui/empty-state';
import { plural } from '../../../shared/utils/plural';
import { originCrumbs, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { type Chip, OverflowChips } from '../../../shared/ui/overflow-chips';
import { catalogOf } from './book';
import { BookCopies } from './book-copies';
import { BookDetails } from './book-details';
import { BookService } from './book.service';
import { LabelDialog, type LabelDialogData } from './label-dialog';
import { LabelText } from './label-text';
import { NewCopiesDialog, type NewCopiesData } from './new-copies-dialog';
import { WorkingLibrary } from '../working-library';

/**
 * Página de un libro (`libros/:id`). Arriba, las migas de vuelta a la lista; en
 * la cabecera, el título con los autores, a la derecha el tejuelo (si tiene) y
 * editar (solo el tejuelo, en un diálogo, si es del catálogo compartido), y los avisos (si hay); debajo, en una fila, la tabla de ejemplares y
 * la ficha (detalles y clasificación) con los descriptores.
 */
@Component({
  selector: 'app-book-page',
  imports: [
    EmptyState,
    ErrorState,
    BookCopies,
    BookDetails,
    HlmBadgeImports,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LabelText,
    NgIcon,
    OverflowChips,
    PageHeader,
    RouterLink,
  ],
  // En fila ocupa el alto que queda (sobre el padding del layout, que se
  // mantiene): la ficha se ajusta a ese alto y los ejemplares hacen scroll
  // por dentro. Apilado, la página crece. El fondo, el de la zona de tarjetas
  // de la lista (surface), de borde a borde: los márgenes negativos cubren el
  // padding del layout y el padding propio lo repone (arriba, 20px: como la
  // cabecera de la lista).
  host: {
    class:
      'flex flex-1 flex-col gap-5 bg-surface -mx-6 -mt-2 -mb-6 px-6 py-5 md:-mx-10 md:-mt-3 md:-mb-10 md:px-10 @4xl/main:min-h-0',
  },
  template: `
    <header class="flex flex-col gap-3">
      <app-page-header class="[&_h1]:text-xl" [title]="book.value()?.title ?? 'Libro'">
        @if (label.value(); as code) {
          <p
            pageDescription
            class="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"
            title="Tejuelo del libro"
          >
            <ng-icon [svg]="icons.label" class="shrink-0" aria-hidden="true" />
            <span class="sr-only">Tejuelo:</span>
            <app-label-text [text]="code" />
          </p>
        }
        @if (catalog(); as c) {
          <span
            pageTitleAddon
            hlmBadge
            variant="outline"
            class="text-muted-foreground"
            tabindex="0"
            [attr.aria-label]="c.label"
            [hlmTooltip]="c.label"
          >
            <ng-icon [svg]="c.icon" aria-hidden="true" />
          </span>
        }
        <div class="ms-auto flex items-center gap-3">
          <!-- Siempre los tres; en cero, apagados. -->
          @if (stock.value(); as s) {
            <ul class="flex flex-wrap items-center gap-1.5" aria-label="Ejemplares">
              <li>
                <span hlmBadge variant="outline" class="h-7 px-2.5 text-muted-foreground">
                  <ng-icon [svg]="icons.loaned" aria-hidden="true" />
                  {{ loaned() }}
                </span>
              </li>
              <li>
                <span
                  hlmBadge
                  variant="outline"
                  [class]="
                    'h-7 px-2.5 ' + (s.damaged ? 'text-destructive' : 'text-muted-foreground')
                  "
                >
                  <ng-icon [svg]="icons.damaged" aria-hidden="true" />
                  {{ damaged() }}
                </span>
              </li>
              <li>
                <span
                  hlmBadge
                  variant="outline"
                  [class]="
                    'h-7 px-2.5 ' +
                    (s.outdatedLabels
                      ? 'text-amber-700 dark:text-outdated'
                      : 'text-muted-foreground')
                  "
                >
                  <ng-icon [svg]="icons.outdated" aria-hidden="true" />
                  {{ outdated() }}
                </span>
              </li>
            </ul>
            <div class="h-4 w-px bg-border" aria-hidden="true"></div>
          }
          @if (book.value()?.shared) {
            <button
              hlmBtn
              type="button"
              variant="outline"
              size="xs"
              class="h-7 px-2.5"
              [disabled]="!library.current()"
              (click)="editLabel()"
            >
              <ng-icon [svg]="icons.edit" />
              Editar
            </button>
          } @else {
            <a
              hlmBtn
              variant="outline"
              size="xs"
              class="h-7 px-2.5"
              [routerLink]="['/libros', id(), 'editar']"
              [state]="{ from: origin }"
            >
              <ng-icon [svg]="icons.edit" />
              Editar
            </a>
          }
        </div>
      </app-page-header>
    </header>

    @if (notFound()) {
      <app-empty-state
        title="Libro no encontrado"
        description="Puede que el enlace esté mal o que el libro ya no exista."
        [icon]="icons.notFound"
      />
    } @else if (book.error()) {
      <app-error-state title="No se pudo cargar el libro" (retry)="book.reload()" />
    } @else if (book.value(); as b) {
      <div [class]="columns">
        <section
          aria-labelledby="copies-heading"
          class="flex min-h-0 flex-col overflow-hidden rounded-md border bg-card @4xl/main:order-last"
        >
          <div class="flex h-11 shrink-0 items-center justify-between gap-4 px-4">
            <h2 id="copies-heading" class="text-sm font-medium text-muted-foreground">
              Ejemplares
              @if (b.copies !== null) {
                <span class="font-normal text-muted-foreground tabular-nums">({{ b.copies }})</span>
              }
            </h2>
            <button
              hlmBtn
              type="button"
              variant="outline"
              size="xs"
              class="h-7 px-2.5"
              [disabled]="!library.current()"
              (click)="addCopies(b.id)"
            >
              <ng-icon [svg]="icons.add" />
              Nuevo
            </button>
          </div>
          <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
          <app-book-copies [bookId]="b.id" [count]="b.copies" [highlight]="highlight()" />
        </section>

        <!-- La ficha, que ocupa lo que queda, y debajo los descriptores. -->
        <div class="flex min-h-0 min-w-0 flex-col gap-5">
          <app-book-details [book]="b" />

          <!--
            Cerrada, una fila con los que caben y +n; al pulsarlo se abre hacia
            arriba, quitándole alto a la ficha, con todos debajo del título.
          -->
          <section
            aria-labelledby="tags-heading"
            class="flex flex-col rounded-sm border border-dashed border-foreground/25"
            [class]="tagsOpen() ? 'shrink-0 overflow-hidden @4xl/main:max-h-80' : 'shrink-0'"
          >
            @if (tagsOpen()) {
              <div class="flex h-11 shrink-0 items-center justify-between gap-4 px-4">
                <h2 id="tags-heading" class="text-sm font-medium text-muted-foreground">
                  Descriptores
                </h2>
                <button
                  hlmBtn
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  class="size-7"
                  aria-label="Contraer"
                  title="Contraer"
                  (click)="tagsOpen.set(false)"
                >
                  <ng-icon [svg]="icons.collapse" />
                </button>
              </div>
              <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
              <ul class="flex min-h-0 flex-wrap content-start gap-1.5 overflow-y-auto p-4">
                @for (tag of b.tags; track tag) {
                  <li>
                    <span hlmBadge variant="outline" [class]="tagChip">{{ tag }}</span>
                  </li>
                }
              </ul>
            } @else {
              <div class="flex h-11 items-center gap-3 px-4">
                <h2 id="tags-heading" class="shrink-0 text-sm font-medium text-muted-foreground">
                  Descriptores
                </h2>
                <div class="h-4 w-px shrink-0 bg-border" aria-hidden="true"></div>
                @if (b.tags.length) {
                  <app-overflow-chips
                    class="min-w-0"
                    [chips]="tagChips()"
                    expandable
                    (expand)="tagsOpen.set(true)"
                  />
                } @else {
                  <span class="text-sm text-muted-foreground">Sin descriptores</span>
                }
              </div>
            }
          </section>
        </div>
      </div>
    } @else {
      <div role="status" aria-label="Cargando" [class]="columns">
        <div hlmSkeleton class="h-[31rem] w-full @4xl/main:order-last @4xl/main:h-auto"></div>
        <div class="flex flex-col gap-5">
          <div hlmSkeleton class="h-[25rem] w-full @4xl/main:h-auto @4xl/main:flex-1"></div>
          <div hlmSkeleton class="h-52 w-full @4xl/main:h-auto @4xl/main:flex-1"></div>
          <div hlmSkeleton class="h-11 w-full"></div>
        </div>
      </div>
    }
  `,
})
export class BookPage {
  private readonly service = inject(BookService);
  protected readonly library = inject(WorkingLibrary);
  private readonly dialog = inject(HlmDialogService);
  private readonly route = inject(ActivatedRoute);
  /** De dónde se llegó, en las migas: Préstamos, un estante... o, sin más, Libros. */
  protected readonly origin = originCrumbs([
    { label: 'Libros', link: '/libros', icon: lucideLibrary },
  ]);
  private readonly params = toSignal(this.route.paramMap);
  /** El ejemplar a resaltar al llegar, p. ej. desde un estante (`?ejemplar=`). */
  protected readonly highlight = toSignal(
    this.route.queryParamMap.pipe(map((q) => Number(q.get('ejemplar')) || undefined)),
  );

  /** `undefined` si el id de la URL no es válido: así no se pide nada. */
  protected readonly id = computed(() => {
    const id = Number(this.params()?.get('id'));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  });
  protected readonly book = resource({
    params: () => this.id(),
    loader: ({ params }) => this.service.detail(params),
  });
  /** El tejuelo del libro en la biblioteca de trabajo, en la cabecera; sin él no sale. */
  protected readonly label = resource({
    params: () => {
      const id = this.id();
      const library = this.library.current();
      return id && library ? { id, library } : undefined;
    },
    loader: ({ params }) => this.service.labelCode(params.id, params.library),
  });
  /** Los ejemplares del libro en la biblioteca de trabajo, en la cabecera. */
  protected readonly stock = resource({
    params: () => {
      const id = this.id();
      const library = this.library.current();
      return id && library ? { id, library } : undefined;
    },
    loader: ({ params }) => this.service.stock(params.id, params.library),
  });

  constructor() {
    setBreadcrumbs(() => [
      ...this.origin,
      { label: this.book.value()?.title ?? 'Libro', icon: lucideBook },
    ]);
  }
  protected readonly notFound = computed(() => {
    const error = this.book.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });

  protected readonly loaned = computed(() => {
    const n = this.stock.value()?.loaned ?? 0;
    return plural(n, 'ejemplar prestado', 'ejemplares prestados');
  });
  protected readonly damaged = computed(() => {
    const n = this.stock.value()?.damaged ?? 0;
    return plural(n, 'ejemplar dañado', 'ejemplares dañados');
  });
  protected readonly outdated = computed(() => {
    const n = this.stock.value()?.outdatedLabels ?? 0;
    return plural(n, 'tejuelo desactualizado', 'tejuelos desactualizados');
  });
  protected readonly catalog = computed(() => {
    const book = this.book.value();
    return book && catalogOf(book.shared);
  });
  /**
   * Ejemplares y detalles en una fila hasta abajo (apilados si no caben, con los
   * ejemplares arriba); en fila, los ejemplares a la derecha y más anchos.
   */
  protected readonly columns =
    'grid gap-5 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:grid-cols-[31rem_minmax(0,1fr)]';
  /** Como las etiquetas de la lista de libros. */
  protected readonly tagChip = 'h-6 px-2.5 font-normal text-muted-foreground';
  protected readonly tagChips = computed(() =>
    (this.book.value()?.tags ?? []).map((label): Chip => ({
      label,
      variant: 'outline',
      class: this.tagChip,
    })),
  );
  /** Si los descriptores están abiertos, con todos a la vista. */
  protected readonly tagsOpen = signal(false);
  private readonly copies = viewChild(BookCopies);

  /** Pide cuántos ejemplares agregar y, si se agregaron, recarga la lista y las cifras. */
  protected addCopies(bookId: number) {
    const library = this.library.current();
    if (!library) return;
    this.dialog
      .open(NewCopiesDialog, {
        closeLabel: 'Cerrar',
        context: { bookId, library } satisfies NewCopiesData,
      })
      .closed$.subscribe((added) => {
        if (!added) return;
        this.copies()?.reload();
        this.stock.reload();
      });
  }

  /**
   * Los del catálogo compartido solo tienen el tejuelo para editar: en un
   * diálogo, y si se guardó, recarga el de la cabecera y las cifras (cambia
   * cuáles están desactualizados).
   */
  protected editLabel() {
    const bookId = this.id();
    const library = this.library.current();
    if (bookId === undefined || !library) return;
    this.dialog
      .open(LabelDialog, {
        closeLabel: 'Cerrar',
        context: { bookId, library } satisfies LabelDialogData,
      })
      .closed$.subscribe((saved) => {
        if (!saved) return;
        this.label.reload();
        this.stock.reload();
      });
  }

  protected readonly icons = {
    add: lucidePlus,
    edit: lucidePencil,
    collapse: lucideChevronUp,
    loaned: lucideNotebookPen,
    damaged: lucideWrench,
    outdated: lucideTag,
    label: lucideTag,
    notFound: lucideSearchX,
  };
}
