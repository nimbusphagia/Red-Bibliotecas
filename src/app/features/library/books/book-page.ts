import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { Component, computed, effect, inject, resource, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBook,
  lucideBookCopy,
  lucidePencil,
  lucideLibrary,
  lucideHammer,
  lucideNotebookPen,
  lucidePlus,
  lucideRefreshCw,
  lucideSearchX,
  lucideTag,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { EmptyState, ErrorState } from '../../../shared/ui/empty-state';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { originCrumbs, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { type BookStock, catalogOf } from './book';
import { BookCopies } from './book-copies';
import { BookDetails } from './book-details';
import { BookService } from './book.service';
import { BookTags } from './book-tags';
import { LabelDialog, type LabelDialogData, type NewCopies } from './label-dialog';
import { LabelText } from './label-text';
import { NewCopiesDialog, type NewCopiesData } from './new-copies-dialog';
import { WorkingLibrary } from '../working-library';

/**
 * Página de un libro (`libros/:id`). Arriba, las migas de vuelta a la lista; en
 * la cabecera, el título y debajo el tejuelo (o «Sin tejuelo») con el botón que
 * edita su patrón en un diálogo; a la derecha las cifras y editar (solo si es
 * de la institución: los del catálogo compartido no tienen más que el tejuelo);
 * debajo, en una fila, la tabla de ejemplares y
 * la ficha (detalles y clasificación) con los descriptores.
 */
@Component({
  selector: 'app-book-page',
  imports: [
    EmptyState,
    ErrorState,
    BookCopies,
    BookDetails,
    BookTags,
    HlmBadgeImports,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LabelText,
    NgIcon,
    PageHeader,
    RouterLink,
    StatList,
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
        @if (label.hasValue()) {
          @let code = label.value();
          <p pageDescription class="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <ng-icon [svg]="icons.label" size="12" class="shrink-0" aria-hidden="true" />
            <span class="sr-only">Tejuelo:</span>
            @if (code) {
              <app-label-text title="Tejuelo del libro" [text]="code" />
            } @else {
              <span>Sin tejuelo</span>
            }
            <button
              hlmBtn
              type="button"
              variant="ghost"
              size="icon-sm"
              class="ms-0.5 size-6 text-muted-foreground"
              aria-label="Editar patrón de tejuelo"
              hlmTooltip="Editar patrón de tejuelo"
              (click)="editLabel()"
            >
              <ng-icon [svg]="icons.edit" size="12" />
            </button>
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
          <!-- Como las cifras de la lista de libros; si fallan, no se muestran. -->
          @if (!stock.error()) {
            <app-stat-list
              label="Ejemplares en la biblioteca"
              [stats]="statCards"
              [values]="stock.value()"
            />
            <div class="h-4 w-px bg-border" aria-hidden="true"></div>
          }
          <!-- Los del catálogo compartido no tienen más que el tejuelo, que se edita arriba. -->
          @if (book.value()?.shared === false) {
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
          <app-book-copies
            [bookId]="b.id"
            [count]="b.copies"
            [highlight]="highlight()"
            (labelChanged)="label.reload(); stock.reload()"
          />
        </section>

        <!-- La ficha y debajo los descriptores, cada uno con su alto; lo que sobre, vacío. -->
        <div class="flex min-h-0 min-w-0 flex-col gap-5">
          <app-book-details [book]="b" />

          <app-book-tags [tags]="b.tags" />
        </div>
      </div>
    } @else {
      <div role="status" aria-label="Cargando" [class]="columns">
        <div hlmSkeleton class="h-[31rem] w-full @4xl/main:order-last @4xl/main:h-auto"></div>
        <div class="flex flex-col gap-5">
          <div hlmSkeleton class="h-72 w-full"></div>
          <div hlmSkeleton class="h-36 w-full"></div>
          <div hlmSkeleton class="h-40 w-full"></div>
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

  /**
   * Al terminar el alta del libro (`state.newCopies`): cuántos ejemplares
   * registrar al crear su tejuelo, que se pide al llegar, con su motivo y estante.
   */
  private newCopies: unknown = inject(Router).currentNavigation()?.extras.state?.['newCopies'];
  private readonly location = inject(Location);

  constructor() {
    setBreadcrumbs(() => [
      ...this.origin,
      { label: this.book.value()?.title ?? 'Libro', icon: lucideBook },
    ]);
    // Una sola vez: se quita del historial para que no vuelva a abrirse al recargar.
    effect(() => {
      const entry = this.newCopies as NewCopies | undefined;
      if (typeof entry?.copies !== 'number' || !this.id() || !this.library.current()) return;
      this.newCopies = undefined;
      const state = { ...(this.location.getState() as object), newCopies: undefined };
      this.location.replaceState(this.location.path(true), '', state);
      untracked(() => this.editLabel(entry));
    });
  }
  protected readonly notFound = computed(() => {
    const error = this.book.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });

  /** Con los mismos iconos que las cifras de la lista de libros. */
  protected readonly statCards: Stat<keyof BookStock>[] = [
    { key: 'copies', label: 'Ejemplares', icon: lucideBookCopy },
    { key: 'loaned', label: 'Prestados', icon: lucideNotebookPen },
    { key: 'outdatedLabels', label: 'Tejuelos desactualizados', icon: lucideRefreshCw },
    { key: 'damaged', label: 'Dañados', icon: lucideHammer },
  ];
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
   * Edita el patrón de tejuelo en un diálogo, sea el libro del catálogo
   * compartido o de la institución; si se guardó, recarga el de la cabecera, los
   * ejemplares y las cifras (cambia cuáles están desactualizados). Con `copies`,
   * al terminar el alta, lo crea con esos ejemplares: el diálogo insiste (no se
   * cierra solo, ni con Escape ni con un click fuera) hasta guardar o dejarlo
   * para más tarde.
   */
  protected editLabel(entry?: NewCopies) {
    const bookId = this.id();
    const library = this.library.current();
    if (bookId === undefined || !library) return;
    this.dialog
      .open(LabelDialog, {
        closeLabel: 'Cerrar',
        context: { bookId, library, ...entry } satisfies LabelDialogData,
        disableClose: entry !== undefined,
        showCloseButton: entry === undefined,
      })
      .closed$.subscribe((saved) => {
        if (!saved) return;
        this.label.reload();
        this.copies()?.reload();
        this.stock.reload();
      });
  }

  protected readonly icons = {
    add: lucidePlus,
    edit: lucidePencil,
    label: lucideTag,
    notFound: lucideSearchX,
  };
}
