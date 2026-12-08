import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideHammer,
  lucidePencil,
  lucideRefreshCw,
  lucideSearch,
  lucideSearchX,
} from '@ng-icons/lucide';
import { EmptyState } from '../../../shared/ui/empty-state';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import type { Crumb } from '../../../layout/breadcrumbs';
import { plural } from '../../../shared/utils/plural';
import { CopiesBadge } from '../../../shared/ui/copies-badge';
import { LoadMore } from '../../../shared/ui/load-more';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
import { CopyActions } from '../copies/copy-actions';
import { CopyTitle } from '../copies/copy-title';
import { COPY_LIST, COPY_ROW, shownLabel } from '../copies/copy';
import { WorkingLibrary } from '../working-library';
import type { Shelf } from './shelf';
import { GeneralShelfIcon } from './general-shelf-icon';
import { ShelfService } from './shelf.service';

/** Detalles del estante elegido en la lista: sus ejemplares, con el título y el tejuelo. */
@Component({
  selector: 'app-shelf-detail',
  imports: [
    EmptyState,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmSeparatorImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    CopyActions,
    CopyTitle,
    CopiesBadge,
    GeneralShelfIcon,
    LoadMore,
    RetryAlert,
    NgIcon,
  ],
  // Con la lista al lado, ocupa el alto de la columna, tenga los ejemplares que tenga,
  // y solo ellos hacen scroll.
  host: { class: '@container flex flex-col gap-5 @4xl/main:h-full' },
  template: `
    <button
      hlmBtn
      type="button"
      variant="ghost"
      size="sm"
      class="-ms-2 self-start @4xl/main:hidden"
      (click)="closed.emit()"
    >
      <ng-icon [svg]="icons.back" aria-hidden="true" />
      Volver a la lista
    </button>

    @let s = shelf();
    <section
      aria-labelledby="shelf-heading"
      class="flex min-h-0 flex-1 flex-col rounded-md border bg-card"
    >
      <header class="flex flex-col gap-2 px-4 py-3">
        <div class="flex min-w-0 items-center gap-2">
          <ng-icon [svg]="icons.shelf" class="shrink-0 text-muted-foreground" aria-hidden="true" />
          <h2 id="shelf-heading" class="min-w-0 truncate font-medium" [title]="s.name">
            {{ s.name }}
          </h2>
          <!-- Como en la tarjeta del estante, junto al nombre. -->
          @if (s.default) {
            <app-general-shelf-icon />
          }
          <app-copies-badge [count]="s.copies" />
          <!-- Como las cifras de la cabecera, aunque sean 0. -->
          <div class="ms-auto flex shrink-0 items-center gap-4 ps-2">
            @for (a of alerts(); track a.label) {
              <span
                class="flex items-center gap-2 rounded-sm text-sm text-muted-foreground tabular-nums focus-ring"
                tabindex="0"
                [hlmTooltip]="a.label"
              >
                <ng-icon [svg]="a.icon" class="shrink-0 text-base" aria-hidden="true" />
                <span aria-hidden="true">{{ a.count }}</span>
                <span class="sr-only">{{ a.label }}</span>
              </span>
            }
          </div>
          <hlm-separator orientation="vertical" class="mx-2 h-5" />
          <button
            hlmBtn
            type="button"
            variant="outline"
            size="xs"
            class="h-7 px-2.5"
            (click)="edit.emit()"
          >
            <ng-icon [svg]="icons.edit" />
            Editar
          </button>
        </div>
        <p class="text-xs break-words text-muted-foreground">
          {{ s.description ?? 'Sin descripción' }}
        </p>
      </header>
      <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
      <div hlmInputGroup class="mx-3 mt-3 mb-2 h-8 w-auto shrink-0">
        <input
          #searchBox
          hlmInputGroupInput
          class="h-8"
          type="search"
          aria-label="Buscar ejemplares del estante"
          placeholder="Buscar por título o tejuelo..."
          [value]="search()"
          (input)="search.set(searchBox.value)"
        />
        <div hlmInputGroupAddon>
          <ng-icon [svg]="icons.search" />
        </div>
      </div>
      @if (copies.error()) {
        <app-retry-alert
          class="p-4"
          message="No se pudieron cargar los ejemplares"
          (retry)="copies.reload()"
        />
      } @else if (!copies.loaded()) {
        <ul role="status" aria-label="Cargando ejemplares" [class]="list">
          @for (i of placeholders; track i) {
            <li [class]="row">
              <div hlmSkeleton class="h-4 w-10"></div>
              <div [class]="cell">
                <div hlmSkeleton class="h-4 w-40"></div>
                <div hlmSkeleton class="h-3 w-24"></div>
              </div>
              <div class="flex justify-end gap-2">
                @for (b of actionPlaceholders; track b) {
                  <div hlmSkeleton class="size-7 rounded-md"></div>
                }
              </div>
            </li>
          }
        </ul>
      } @else if (copies.items().length) {
        <ul [class]="list" aria-label="Ejemplares del estante">
          @for (c of copies.items(); track c.id) {
            <li [class]="row">
              <span class="tabular-nums">#{{ c.id }}</span>
              <app-copy-title
                [bookId]="c.bookId"
                [title]="c.bookTitle"
                [label]="shownLabel(c)"
                [isbn]="c.isbn"
                [highlight]="c.id"
                [from]="from()"
              />
              <app-copy-actions
                [copy]="c"
                [bookId]="c.bookId"
                (changed)="copies.reload(); changed.emit()"
              />
            </li>
          }
          @if (copies.hasMore()) {
            <li class="col-span-full">
              <app-load-more #end [list]="copies" />
            </li>
          }
        </ul>
      } @else {
        @if (query()) {
          <!-- Grid para que ocupe lo que queda del recuadro. -->
          <div class="grid flex-1 p-4">
            <app-empty-state
              title="Sin resultados"
              description="Prueba con otra búsqueda."
              [icon]="emptyIcon"
            />
          </div>
        } @else {
          <p class="p-4 text-sm text-muted-foreground">No hay ejemplares en este estante.</p>
        }
      }
    </section>
  `,
})
export class ShelfDetail {
  /** Sin resultados de la búsqueda, como en las listas (ver `ListPage`). */
  protected readonly emptyIcon = lucideSearchX;
  private readonly service = inject(ShelfService);
  private readonly library = inject(WorkingLibrary);

  readonly shelf = input.required<Shelf>();
  /** Volver a la lista, cuando no caben los dos. */
  readonly closed = output<void>();
  /** Cambiar el nombre o la descripción. */
  readonly edit = output<void>();
  /** Cambió un ejemplar desde sus acciones: pueden cambiar las cifras del estante. */
  readonly changed = output<void>();

  /** Aparte, para no volver a pedirlos si solo cambia el estante. */
  private readonly shelfId = computed(() => this.shelf().id);
  /** Las migas que la página del libro pone delante: vuelven a este estante. */
  protected readonly from = computed((): Crumb[] => [
    { label: 'Estantería', link: `/libros/estantes/${this.shelfId()}`, icon: lucideShelvingUnit },
  ]);
  /**
   * Una señal suelta y no `linkedSignal` del estante: `debounced` la lee al crearse,
   * antes de que llegue el input.
   */
  protected readonly search = signal('');
  private readonly typed = debounced(computed(() => this.search().trim()));
  /** Al vaciarla (o cambiar de estante) no espera a la pausa. */
  protected readonly query = computed(() => (this.search().trim() ? this.typed() : ''));
  private readonly end = viewChild('end', { read: ElementRef<HTMLElement> });
  /**
   * Por páginas, al llegar al final. Mientras se busca se quedan los anteriores, en
   * vez del esqueleto en cada tecla; al cambiar de estante sí se vacía.
   */
  protected readonly copies = pagedList({
    criteria: () => {
      const library = this.library.current();
      return library && { shelfId: this.shelfId(), library, search: this.query() };
    },
    load: (params) => this.service.copies(params),
    end: this.end,
    keep: (previous, next) => previous.shelfId === next.shelfId,
  });

  protected readonly shownLabel = shownLabel;
  protected readonly placeholders = [1, 2, 3];
  protected readonly actionPlaceholders = [1, 2, 3];
  protected readonly icons = {
    back: lucideArrowLeft,
    edit: lucidePencil,
    shelf: lucideShelvingUnit,
    search: lucideSearch,
  };

  constructor() {
    // Se vacía al cambiar de estante.
    effect(() => {
      this.shelfId();
      untracked(() => this.search.set(''));
    });
  }

  /** Dañados, con el icono de reparar, y desactualizados, con el de actualizar el tejuelo. */
  protected readonly alerts = computed(() => {
    const s = this.shelf();
    return [
      {
        count: s.damagedCopies,
        label: plural(s.damagedCopies, 'dañado', 'dañados'),
        icon: lucideHammer,
      },
      {
        count: s.outdatedLabels,
        label: plural(s.outdatedLabels, 'desactualizado', 'desactualizados'),
        icon: lucideRefreshCw,
      },
    ];
  });

  /**
   * Como los ejemplares de un préstamo: número, título (tejuelo debajo) y acciones.
   * Las filas son subgrids, así que el número mide lo del más ancho y alinea entre filas.
   */
  protected readonly list = `${COPY_LIST} relative min-h-0 grid-cols-[auto_minmax(0,1fr)_auto] content-start gap-x-5 overflow-y-auto`;
  protected readonly row = COPY_ROW;
  protected readonly cell = 'flex min-w-0 flex-col items-start gap-0.5';
}
