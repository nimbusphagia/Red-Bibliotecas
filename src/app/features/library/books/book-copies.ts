import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  resource,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowRightLeft,
  lucideArrowUp,
  lucideFlag,
  lucideHammer,
  lucidePrinter,
  lucideRefreshCw,
  lucideTag,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import type { BookCopy, LabelState } from './book';
import { BookService } from './book.service';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { LabelText } from './label-text';
import { WorkingLibrary } from '../working-library';

/** Placeholders al cargar: tantos como ejemplares, sin pasarse. */
const MAX_PLACEHOLDERS = 5;
/** Lo que dura resaltado el ejemplar de `highlight`. */
const FLASH_MS = 2500;

/** Acción del tejuelo según su estado. */
const LABEL_ACTIONS: Record<LabelState, { label: string; icon: string }> = {
  LABELLED: { label: 'Imprimir', icon: lucidePrinter },
  OUTDATED: { label: 'Actualizar', icon: lucideRefreshCw },
  UNLABELLED: { label: 'Etiquetar', icon: lucideTag },
  NO_PATTERN: { label: 'Etiquetar', icon: lucideTag },
};

/**
 * Ejemplares de un libro, en la página del libro, en una lista de alto fijo
 * con scroll: id, tejuelo, estante (enlace a su página) y acciones.
 * Las acciones (reportar o reparar, mover, el tejuelo y prestar o devolver) son
 * solo iconos, con el nombre en un tooltip; reparar, etiquetar, actualizar y
 * devolver, resaltadas. Aún no hacen nada.
 */
@Component({
  selector: 'app-book-copies',
  imports: [
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LabelText,
    NgIcon,
    RouterLink,
  ],
  // Apilada, alto fijo; en fila, el que deja la página.
  host: {
    class: 'block h-[28rem] overflow-y-auto @4xl/main:h-auto @4xl/main:min-h-0 @4xl/main:flex-1',
  },
  template: `
    @if (copies.error()) {
      <div role="alert" class="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground">
        No se pudieron cargar los ejemplares
        <button hlmBtn type="button" variant="outline" size="sm" (click)="copies.reload()">
          Reintentar
        </button>
      </div>
    } @else if (copies.isLoading() || library.libraries.isLoading()) {
      <ul role="status" aria-label="Cargando ejemplares" [class]="list">
        @for (i of placeholders(); track i) {
          <li [class]="row">
            <div hlmSkeleton class="h-4 w-10"></div>
            <div hlmSkeleton class="h-4 w-24"></div>
            <div hlmSkeleton class="h-4 w-20"></div>
            <div hlmSkeleton class="h-7 w-34"></div>
          </li>
        }
      </ul>
    } @else {
      <ul [class]="list">
        @for (c of copies.value(); track c.id) {
          <li [class]="c.id === flashing() ? flashRow : row" [attr.data-copy]="c.id">
            <span class="tabular-nums">#{{ c.id }}</span>
            <span class="flex min-w-0 items-center gap-2">
              <span class="min-w-0 truncate">
                @if (c.label.state === 'NO_PATTERN') {
                  <span class="text-muted-foreground">Sin patrón de tejuelo</span>
                } @else {
                  <!-- Sin poner, el que toca; si no, el que tiene puesto. -->
                  @let text = c.label.state === 'UNLABELLED' ? c.label.text : c.label.placedText;
                  <app-label-text [text]="text" class="text-muted-foreground" />
                  @if (c.label.state === 'OUTDATED') {
                    <span class="sr-only">(desactualizado, debe ser {{ c.label.text }})</span>
                  }
                }
              </span>
            </span>
            <a
              hlmBtn
              variant="ghost"
              size="sm"
              class="-mx-3 h-7 justify-self-start text-muted-foreground"
              [routerLink]="['/libros/estantes', c.shelfId]"
            >
              <ng-icon [svg]="icons.shelf" aria-hidden="true" />
              {{ c.shelfName }}
              <span class="sr-only">({{ c.libraryName }})</span>
            </a>

            <div
              role="group"
              class="flex justify-end gap-2 [&>button]:size-7"
              [attr.aria-label]="'Acciones del ejemplar ' + c.id"
            >
              @if (c.damaged) {
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  class="border-damaged/50 text-damaged hover:text-damaged dark:border-damaged/50"
                  size="icon-sm"
                  aria-label="Reparar"
                  hlmTooltip="Reparar"
                >
                  <ng-icon [svg]="icons.repair" />
                </button>
              } @else {
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Reportar"
                  hlmTooltip="Reportar"
                  [hlmDropdownMenuTrigger]="report"
                  align="end"
                >
                  <ng-icon [svg]="icons.report" />
                </button>
              }
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Mover"
                hlmTooltip="Mover"
              >
                <ng-icon [svg]="icons.move" />
              </button>
              @let label = labelActions[c.label.state];
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="icon-sm"
                [class]="labelButton[c.label.state]"
                [attr.aria-label]="label.label"
                [hlmTooltip]="label.label"
              >
                <ng-icon [svg]="label.icon" />
              </button>
              @let loan = loanAction(c);
              <button
                hlmBtn
                type="button"
                [variant]="c.status === 'ON_LOAN' ? 'default' : 'outline'"
                size="icon-sm"
                [class]="c.status === 'ON_LOAN' ? returnButton : ''"
                [attr.aria-label]="loan.label"
                [hlmTooltip]="loan.label"
              >
                <ng-icon [svg]="loan.icon" />
              </button>
            </div>
          </li>
        } @empty {
          <li class="col-span-full py-3 text-sm text-muted-foreground">No hay ejemplares.</li>
        }
      </ul>
    }

    <ng-template #report>
      <div hlmDropdownMenu>
        <button hlmDropdownMenuItem type="button">Perdido</button>
        <button hlmDropdownMenuItem type="button">Dañado</button>
      </div>
    </ng-template>
  `,
})
export class BookCopies {
  private readonly service = inject(BookService);
  protected readonly library = inject(WorkingLibrary);

  readonly bookId = input.required<number>();
  /** Los que dice la lista; solo para los placeholders. */
  readonly count = input<number | null>(null);
  /** Un ejemplar a resaltar unos segundos al cargar, p. ej. al llegar desde un estante. */
  readonly highlight = input<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly flashing = signal<number | undefined>(undefined);

  constructor() {
    // Una vez por id, cuando ya está en la lista: lo resalta y lo trae a la vista.
    let shown: number | undefined;
    afterRenderEffect(() => {
      const id = this.highlight();
      if (!id || id === shown || !this.copies.value().some((c) => c.id === id)) return;
      shown = id;
      this.flashing.set(id);
      this.host.nativeElement
        .querySelector(`[data-copy="${id}"]`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      setTimeout(() => this.flashing.set(undefined), FLASH_MS);
    });
  }

  /** Sin biblioteca (aún cargando) no se pide nada. */
  protected readonly copies = resource({
    params: () => {
      const library = this.library.current();
      return library && { bookId: this.bookId(), library };
    },
    loader: ({ params }) => this.service.copies(params.bookId, params.library),
    defaultValue: [],
  });

  /**
   * Id, tejuelo, estante y
   * acciones. Las filas son subgrids de la lista, así que cada columna mide lo
   * que su dato más ancho y alinean entre filas; lo que sobra se reparte entre
   * columnas (`justify-between`), con las acciones al final. Cada fila, una
   * tarjeta aparte.
   */
  protected readonly list = 'grid grid-cols-[repeat(4,auto)] justify-between gap-x-6 gap-y-2 p-3';
  protected readonly row =
    'col-span-full grid grid-cols-subgrid items-center rounded-md border bg-muted/40 px-3 py-2 text-sm transition-[background-color,border-color,box-shadow] duration-700';
  /** La fila de `highlight`, mientras dura el resaltado. */
  protected readonly flashRow = `${this.row} border-primary/60 bg-primary/10 ring-2 ring-primary/30`;
  /** Etiquetar y actualizar, con el borde y el icono de color. */
  protected readonly labelButton: Record<LabelState, string> = {
    NO_PATTERN: 'border-primary/50 text-primary hover:text-primary dark:border-primary/50',
    UNLABELLED: 'border-primary/50 text-primary hover:text-primary dark:border-primary/50',
    OUTDATED: 'border-outdated/50 text-outdated hover:text-outdated dark:border-outdated/50',
    LABELLED: '',
  };
  /** Devolver, en blanco (en oscuro, el crema del texto). */
  protected readonly returnButton =
    '[--primary:white] [--primary-foreground:black] dark:[--primary:var(--foreground)]';
  protected readonly labelActions = LABEL_ACTIONS;
  protected readonly icons = {
    report: lucideFlag,
    repair: lucideHammer,
    move: lucideArrowRightLeft,
    shelf: lucideShelvingUnit,
  };

  /** Vuelve a pedirlos, p. ej. tras agregar ejemplares. */
  reload() {
    this.copies.reload();
  }

  protected readonly placeholders = computed(() => {
    const n = Math.min(Math.max(this.count() ?? 1, 1), MAX_PLACEHOLDERS);
    return Array.from({ length: n }, (_, i) => i);
  });

  protected loanAction(c: BookCopy) {
    return c.status === 'ON_LOAN'
      ? { label: 'Devolver', icon: lucideArrowDown }
      : { label: 'Prestar', icon: lucideArrowUp };
  }
}
