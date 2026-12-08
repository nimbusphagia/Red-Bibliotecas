import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideSearchX } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { EmptyState } from '../../../shared/ui/empty-state';
import { LoadMore } from '../../../shared/ui/load-more';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { pagedList } from '../../../shared/utils/paged-list';
import { CopyActions } from '../copies/copy-actions';
import { COPY_LIST, COPY_ROW, shownLabel } from '../copies/copy';
import { BookService } from './book.service';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { LabelText } from './label-text';
import { WorkingLibrary } from '../working-library';

/** Placeholders al cargar: tantos como ejemplares, sin pasarse. */
const MAX_PLACEHOLDERS = 5;
/** Lo que dura resaltado el ejemplar de `highlight`. */
const FLASH_MS = 2500;

/**
 * Ejemplares de un libro, en la página del libro, en una lista de alto fijo
 * con scroll: número, tejuelo, el estante (un botón a su página, con el nombre
 * en un tooltip) y acciones.
 */
@Component({
  selector: 'app-book-copies',
  imports: [
    RetryAlert,
    CopyActions,
    EmptyState,
    HlmBadgeImports,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LabelText,
    LoadMore,
    NgIcon,
    RouterLink,
  ],
  // Apilada, alto fijo; en fila, el que deja la página.
  host: {
    class:
      'relative block h-[28rem] overflow-y-auto @4xl/main:h-auto @4xl/main:min-h-0 @4xl/main:flex-1',
  },
  template: `
    @if (copies.error()) {
      <app-retry-alert
        class="px-4 py-3"
        message="No se pudieron cargar los ejemplares"
        (retry)="copies.reload()"
      />
    } @else if (!copies.loaded()) {
      <ul role="status" aria-label="Cargando ejemplares" [class]="list">
        @for (i of placeholders(); track i) {
          <li [class]="row">
            <div hlmSkeleton class="h-5 w-9"></div>
            <div hlmSkeleton class="h-4 w-24"></div>
            <div hlmSkeleton class="h-7 w-34"></div>
          </li>
        }
      </ul>
    } @else if (!copies.items().length) {
      <!-- Como el «Sin resultados» de las listas, ocupando el recuadro. -->
      <div class="grid h-full p-4">
        <app-empty-state
          title="Sin resultados"
          description="Este libro no tiene ejemplares en esta biblioteca."
          [icon]="icons.empty"
        />
      </div>
    } @else {
      <ul [class]="list">
        @for (c of copies.items(); track c.id) {
          <li [class]="c.id === flashing() ? flashRow : row" [attr.data-copy]="c.id">
            <span
              hlmBadge
              variant="outline"
              class="px-1.5 font-normal text-muted-foreground tabular-nums"
              >#{{ c.id }}</span
            >
            <span class="min-w-0 truncate pe-4 font-medium">
              @if (c.label.state === 'NO_PATTERN') {
                <span class="text-muted-foreground">Sin patrón de tejuelo</span>
              } @else {
                <app-label-text [text]="shownLabel(c)" />
                @if (c.label.state === 'OUTDATED') {
                  <span class="sr-only">(desactualizado, debe ser {{ c.label.text }})</span>
                }
              }
            </span>
            <div class="flex items-center gap-2">
              <!-- Como las acciones, pero lleva a la página del estante. -->
              <a
                hlmBtn
                variant="outline"
                size="icon-sm"
                class="size-7"
                [attr.aria-label]="'Estante: ' + c.shelfName + ' (' + c.libraryName + ')'"
                [hlmTooltip]="c.shelfName"
                [routerLink]="['/libros/estantes', c.shelfId]"
              >
                <ng-icon [svg]="icons.shelf" />
              </a>
              <app-copy-actions
                [copy]="c"
                [bookId]="bookId()"
                (changed)="reload(); changed.emit()"
              />
            </div>
          </li>
        }
        @if (copies.hasMore()) {
          <li class="col-span-full">
            <app-load-more #end [list]="copies" />
          </li>
        }
      </ul>
    }
  `,
})
export class BookCopies {
  private readonly service = inject(BookService);
  private readonly library = inject(WorkingLibrary);

  readonly bookId = input.required<number>();
  /** Los que dice la lista; solo para los placeholders. */
  readonly count = input<number | null>(null);
  /** Un ejemplar a resaltar unos segundos al cargar, p. ej. al llegar desde un estante. */
  readonly highlight = input<number>();
  /**
   * Cambió un ejemplar desde sus acciones (el patrón del libro, un daño...); la lista ya se
   * recarga sola.
   */
  readonly changed = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly flashing = signal<number | undefined>(undefined);

  constructor() {
    // Una vez por id, cuando ya está en la lista (pide páginas hasta que llegue):
    // lo resalta y lo trae a la vista.
    let shown: number | undefined;
    afterRenderEffect(() => {
      const id = this.highlight();
      if (!id || id === shown || !this.copies.loaded()) return;
      if (!this.copies.items().some((c) => c.id === id)) {
        if (this.copies.hasMore() && this.copies.more() === 'idle') this.copies.loadMore();
        return;
      }
      shown = id;
      this.flashing.set(id);
      this.host.nativeElement
        .querySelector(`[data-copy="${id}"]`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      setTimeout(() => this.flashing.set(undefined), FLASH_MS);
    });
  }

  private readonly end = viewChild('end', { read: ElementRef<HTMLElement> });
  /**
   * Por páginas, al llegar al final; al cambiar de libro se vacía. Sin biblioteca
   * (aún cargando) no se pide nada.
   */
  protected readonly copies = pagedList({
    criteria: () => {
      const library = this.library.current();
      return library && { bookId: this.bookId(), library };
    },
    load: (params) => this.service.copies(params),
    end: this.end,
    keep: (previous, next) => previous.bookId === next.bookId,
  });

  /**
   * Número, tejuelo y botones (estante y acciones). Las filas son subgrids
   * de la lista, así que el número mide lo que el más ancho y los tejuelos
   * alinean entre filas; el número, pegado al tejuelo, y lo que sobra, para el
   * tejuelo, con las acciones al final. Cada fila, una tarjeta aparte.
   */
  protected readonly list = `${COPY_LIST} grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2.5`;
  protected readonly shownLabel = shownLabel;
  protected readonly icons = {
    shelf: lucideShelvingUnit,
    empty: lucideSearchX,
  };
  protected readonly row = `${COPY_ROW} transition-[background-color,border-color,box-shadow] duration-700`;
  /** La fila de `highlight`, mientras dura el resaltado. */
  protected readonly flashRow = `${this.row} border-primary/60 bg-primary/10 ring-2 ring-primary/30`;

  /** Vuelve a pedirlos, p. ej. tras agregar ejemplares. */
  reload() {
    this.copies.reload();
  }

  protected readonly placeholders = computed(() => {
    const n = Math.min(Math.max(this.count() ?? 1, 1), MAX_PLACEHOLDERS);
    return Array.from({ length: n }, (_, i) => i);
  });
}
