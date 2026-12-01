import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, resource, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBook,
  lucideChevronUp,
  lucideCircleAlert,
  lucidePencil,
  lucideLibraryBig,
  lucidePlus,
  lucideSearchX,
  lucideTag,
  lucideWrench,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { type Chip, OverflowChips } from '../../../shared/ui/overflow-chips';
import { catalogOf, names } from './book';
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
 * editar (solo el tejuelo, en un diálogo, si es del catálogo compartido), y los avisos (si hay); debajo, en una fila, la ficha (clasificación y
 * detalles) y la tabla de ejemplares.
 */
@Component({
  selector: 'app-book-page',
  imports: [
    BookCopies,
    BookDetails,
    HlmBadgeImports,
    HlmButtonImports,
    HlmEmptyImports,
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
  // padding del layout y el padding propio lo repone (arriba, 24px: como la
  // cabecera de la lista).
  host: {
    class:
      'flex flex-1 flex-col gap-6 bg-surface -mx-6 -mt-2 -mb-6 px-6 pt-6 pb-6 md:-mx-10 md:-mt-3 md:-mb-10 md:px-10 md:pt-6 md:pb-10 @4xl/main:min-h-0',
  },
  template: `
    <header class="flex flex-col gap-3">
      <app-page-header [title]="book.value()?.title ?? 'Libro'" [description]="writers()">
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
          @if (label.value(); as code) {
            <span
              hlmBadge
              variant="outline"
              class="h-auto gap-2 bg-muted px-3 py-1 text-sm text-muted-foreground"
              title="Tejuelo del libro"
            >
              <span class="sr-only">Tejuelo:</span>
              <app-label-text [text]="code" />
            </span>
            <div class="h-4 w-px bg-border" aria-hidden="true"></div>
          }
          @if (book.value()?.shared) {
            <button
              hlmBtn
              type="button"
              variant="outline"
              size="sm"
              [disabled]="!library.current()"
              (click)="editLabel()"
            >
              <ng-icon [svg]="icons.edit" />
              Editar
            </button>
          } @else {
            <a hlmBtn variant="outline" size="sm" [routerLink]="['/libros', id(), 'editar']">
              <ng-icon [svg]="icons.edit" />
              Editar
            </a>
          }
        </div>
      </app-page-header>

      @let loaded = book.value();
      @if (loaded && (loaded.damagedCopies || loaded.outdatedLabels)) {
        <ul class="flex flex-wrap gap-1.5" aria-label="Avisos">
          @if (loaded.damagedCopies) {
            <li>
              <span hlmBadge variant="outline" class="text-destructive">
                <ng-icon [svg]="icons.damaged" aria-hidden="true" />
                {{ damaged() }}
              </span>
            </li>
          }
          @if (loaded.outdatedLabels) {
            <li>
              <span hlmBadge variant="outline" class="text-amber-700 dark:text-amber-500">
                <ng-icon [svg]="icons.outdated" aria-hidden="true" />
                {{ outdated() }}
              </span>
            </li>
          }
        </ul>
      }
    </header>

    @if (notFound()) {
      <div hlmEmpty class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.notFound" /></div>
          <div hlmEmptyTitle>Libro no encontrado</div>
          <div hlmEmptyDescription>Puede que el enlace esté mal o que el libro ya no exista.</div>
        </div>
      </div>
    } @else if (book.error()) {
      <div hlmEmpty role="alert" class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.error" /></div>
          <div hlmEmptyTitle>No se pudo cargar el libro</div>
          <div hlmEmptyDescription>Revisa tu conexión e inténtalo de nuevo.</div>
        </div>
        <div hlmEmptyContent>
          <button hlmBtn type="button" variant="outline" (click)="book.reload()">Reintentar</button>
        </div>
      </div>
    } @else if (book.value(); as b) {
      <div [class]="columns">
        <app-book-details [book]="b" />

        <!-- Ejemplares, que ocupan lo que queda, y debajo los descriptores. -->
        <div class="flex min-h-0 flex-col gap-8">
          <section
            aria-labelledby="copies-heading"
            class="flex min-h-0 flex-col overflow-hidden rounded-md border bg-card @4xl/main:flex-1"
          >
            <div class="flex items-center justify-between gap-4 px-4 py-3.5">
              <h2 id="copies-heading" class="text-base font-medium text-muted-foreground">
                Ejemplares
                @if (b.copies !== null) {
                  <span class="font-normal text-muted-foreground tabular-nums"
                    >({{ b.copies }})</span
                  >
                }
              </h2>
              <button
                hlmBtn
                type="button"
                size="xs"
                class="-my-0.5 h-7 px-3"
                [disabled]="!library.current()"
                (click)="addCopies(b.id)"
              >
                <ng-icon [svg]="icons.add" strokeWidth="2.75" />
                Nuevo
              </button>
            </div>
            <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
            <app-book-copies [bookId]="b.id" [count]="b.copies" />
          </section>

          <!--
            Cerrada, una fila con los que caben y +n; al pulsarlo se abre hacia
            abajo, quitándole alto a los ejemplares, con todos debajo del título.
          -->
          <section
            aria-labelledby="tags-heading"
            class="flex flex-col rounded-md border bg-card"
            [class]="tagsOpen() ? 'min-h-0 overflow-hidden' : 'shrink-0'"
          >
            @if (tagsOpen()) {
              <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                <h2 id="tags-heading" class="text-base font-medium text-muted-foreground">
                  Descriptores
                </h2>
                <button
                  hlmBtn
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  class="-my-1"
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
              <div class="flex items-center gap-4 px-4 py-3">
                <h2 id="tags-heading" class="shrink-0 text-base font-medium text-muted-foreground">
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
        <div class="flex flex-col gap-8">
          <div hlmSkeleton class="h-[25rem] w-full @4xl/main:h-auto @4xl/main:flex-1"></div>
          <div hlmSkeleton class="h-52 w-full @4xl/main:h-auto @4xl/main:flex-1"></div>
        </div>
        <div class="flex flex-col gap-8">
          <div hlmSkeleton class="h-[31rem] w-full @4xl/main:h-auto @4xl/main:flex-1"></div>
          <div hlmSkeleton class="h-14 w-full"></div>
        </div>
      </div>
    }
  `,
})
export class BookPage {
  private readonly service = inject(BookService);
  protected readonly library = inject(WorkingLibrary);
  private readonly dialog = inject(HlmDialogService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);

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

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Libros', link: '/libros', icon: lucideLibraryBig },
      { label: this.book.value()?.title ?? 'Libro', icon: lucideBook },
    ]);
  }
  protected readonly notFound = computed(() => {
    const error = this.book.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });

  protected readonly damaged = computed(() => {
    const n = this.book.value()?.damagedCopies ?? 0;
    return n === 1 ? '1 ejemplar dañado' : `${n} ejemplares dañados`;
  });
  protected readonly outdated = computed(() => {
    const n = this.book.value()?.outdatedLabels ?? 0;
    return n === 1 ? '1 tejuelo desactualizado' : `${n} tejuelos desactualizados`;
  });
  protected readonly catalog = computed(() => {
    const book = this.book.value();
    return book && catalogOf(book.shared);
  });
  /** Bajo el título; los demás colaboradores van en la ficha. */
  protected readonly writers = computed(() => {
    const writers = this.book.value()?.writers ?? [];
    return writers.length ? names(writers) : undefined;
  });
  /** Detalles y ejemplares en una fila hasta abajo (apilados si no caben); la tabla, más ancha. */
  protected readonly columns =
    'grid gap-8 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:grid-cols-[30rem_minmax(0,1fr)]';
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

  /** Pide cuántos ejemplares agregar y, si se agregaron, recarga la lista. */
  protected addCopies(bookId: number) {
    const library = this.library.current();
    if (!library) return;
    this.dialog
      .open(NewCopiesDialog, {
        closeLabel: 'Cerrar',
        context: { bookId, library } satisfies NewCopiesData,
      })
      .closed$.subscribe((added) => {
        if (added) this.copies()?.reload();
      });
  }

  /**
   * Los del catálogo compartido solo tienen el tejuelo para editar: en un
   * diálogo, y si se guardó, recarga el de la cabecera.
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
        if (saved) this.label.reload();
      });
  }

  protected readonly icons = {
    add: lucidePlus,
    edit: lucidePencil,
    collapse: lucideChevronUp,
    damaged: lucideWrench,
    outdated: lucideTag,
    error: lucideCircleAlert,
    notFound: lucideSearchX,
  };
}
