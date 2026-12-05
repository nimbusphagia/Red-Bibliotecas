import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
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
 * con scroll: número, tejuelo y, debajo, estante (enlace a su página), y
 * acciones.
 */
@Component({
  selector: 'app-book-copies',
  imports: [
    RetryAlert,
    CopyActions,
    HlmBadgeImports,
    HlmSkeletonImports,
    LabelText,
    LoadMore,
    NgIcon,
    RouterLink,
  ],
  // Apilada, alto fijo; en fila, el que deja la página.
  host: {
    class: 'block h-[28rem] overflow-y-auto @4xl/main:h-auto @4xl/main:min-h-0 @4xl/main:flex-1',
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
            <div hlmSkeleton class="h-5 w-9 self-start"></div>
            <div class="flex flex-col gap-1.5 pe-4">
              <div hlmSkeleton class="h-4 w-24"></div>
              <div hlmSkeleton class="h-3 w-28"></div>
            </div>
            <div hlmSkeleton class="h-7 w-34"></div>
          </li>
        }
      </ul>
    } @else {
      <ul [class]="list">
        @for (c of copies.items(); track c.id) {
          <li [class]="c.id === flashing() ? flashRow : row" [attr.data-copy]="c.id">
            <span
              hlmBadge
              variant="outline"
              class="self-start px-1.5 font-normal text-muted-foreground tabular-nums"
              >#{{ c.id }}</span
            >
            <div class="flex min-w-0 flex-col pe-4">
              <span class="min-w-0 truncate font-medium">
                @if (c.label.state === 'NO_PATTERN') {
                  <span class="text-muted-foreground">Sin patrón de tejuelo</span>
                } @else {
                  <app-label-text [text]="shownLabel(c)" />
                  @if (c.label.state === 'OUTDATED') {
                    <span class="sr-only">(desactualizado, debe ser {{ c.label.text }})</span>
                  }
                }
              </span>
              <a
                class="flex min-w-0 items-center gap-1 self-start text-xs text-muted-foreground hover:text-foreground hover:underline"
                [routerLink]="['/libros/estantes', c.shelfId]"
              >
                <ng-icon [svg]="icons.shelf" class="shrink-0" aria-hidden="true" />
                <span class="sr-only">Estante:</span>
                <span class="truncate">{{ c.shelfName }}</span>
                <span class="sr-only">({{ c.libraryName }})</span>
              </a>
            </div>
            <app-copy-actions [copy]="c" />
          </li>
        } @empty {
          <li class="col-span-full py-3 text-sm text-muted-foreground">No hay ejemplares.</li>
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
   * Número, tejuelo (con el estante debajo) y acciones. Las filas son subgrids
   * de la lista, así que el número mide lo que el más ancho y los tejuelos
   * alinean entre filas; el número, pegado al tejuelo, y lo que sobra, para el
   * tejuelo, con las acciones al final. Cada fila, una tarjeta aparte.
   */
  protected readonly list = `${COPY_LIST} grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2.5`;
  protected readonly shownLabel = shownLabel;
  protected readonly icons = {
    shelf: lucideShelvingUnit,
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
