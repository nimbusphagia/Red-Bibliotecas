import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCircleCheck,
  lucideClipboardClock,
  lucidePackageMinus,
  lucideSearch,
  lucideSearchX,
  lucideX,
} from '@ng-icons/lucide';
import { EmptyState } from '../../../shared/ui/empty-state';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { Session } from '../../../core/auth/session';
import { setBreadcrumbs, type Crumb } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { QuickFilter } from '../../../shared/forms/quick-filter';
import type { Option } from '../../../shared/models';
import { LoadMore } from '../../../shared/ui/load-more';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { debounced } from '../../../shared/utils/debounced';
import { matching } from '../../../shared/utils/matching';
import { pagedList } from '../../../shared/utils/paged-list';
import { plural } from '../../../shared/utils/plural';
import { CopyTitle } from '../copies/copy-title';
import { COPY_LIST, COPY_ROW, SELECTED_COPY_ROW, shownLabel } from '../copies/copy';
import type { LabelCopy } from '../labels/label';
import { LabelService } from '../labels/label.service';
import { ShelfService } from '../shelves/shelf.service';
import { WorkingLibrary } from '../working-library';
import {
  ExitCopiesDialog,
  type ExitCopiesDialogData,
  type ExitedCopies,
} from './exit-copies-dialog';
import { EXIT_REASONS, MAX_EXITED, MOVEMENT_REASONS } from './movement';

/** Lo que dura el aviso de la salida. */
const NOTICE_MS = 8000;

/**
 * Registrar una salida (`inventario/salida`), como la página de reorganizar: los ejemplares
 * disponibles de la biblioteca con su estante y, al lado, los marcados, que salen juntos del
 * inventario con un motivo.
 */
@Component({
  selector: 'app-stock-exit-page',
  imports: [
    EmptyState,
    HlmBadgeImports,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    CopyTitle,
    LoadMore,
    NgIcon,
    PageHeader,
    QuickFilter,
    RetryAlert,
    RouterLink,
  ],
  // Hasta el borde inferior de la pantalla; la página queda fija y cada lista lleva su propio
  // scroll.
  host: { class: 'flex min-h-0 flex-1 flex-col gap-5 -mb-6 md:-mb-10' },
  template: `
    <app-page-header
      class="pt-2 md:pt-3 [&_p]:mt-1.5"
      title="Salida"
      description="Saca ejemplares del inventario de la biblioteca por pérdida, daño o descarte."
      [icon]="icons.exit"
    />

    <!-- Hasta el borde inferior de la pantalla, como la lista de las otras páginas. -->
    <div
      class="-mx-6 flex min-h-0 flex-1 flex-col gap-5 border-t bg-surface px-6 pt-7 pb-5 md:-mx-10 md:px-10 @4xl/main:flex-row"
    >
      <section
        aria-label="Ejemplares"
        class="@container flex min-h-0 min-w-0 flex-1 flex-col rounded-md border bg-card"
      >
        <header class="flex shrink-0 flex-wrap items-center gap-3 px-4 py-3">
          <div hlmInputGroup class="h-8 w-full shrink-0 @2xl:w-96">
            <input
              #searchBox
              hlmInputGroupInput
              class="h-8"
              type="search"
              aria-label="Buscar ejemplares"
              placeholder="Buscar por título o tejuelo..."
              [value]="search()"
              (input)="search.set(searchBox.value)"
            />
            <div hlmInputGroupAddon>
              <ng-icon [svg]="icons.search" />
            </div>
          </div>
          <!-- Como en un préstamo nuevo: se elige ahí mismo, buscando; con valor, se quita. -->
          <app-quick-filter
            class="max-w-full"
            name="Estante"
            [value]="shelf()"
            [fetchOptions]="shelfOptions"
            (picked)="shelf.set($event)"
            (cleared)="shelf.set(undefined)"
          />
        </header>
        <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
        <!-- Solo la lista hace scroll; relative para que los sr-only de las filas no estiren la página. -->
        <div class="relative min-h-0 flex-1 overflow-y-auto">
          @if (copies.error()) {
            <app-retry-alert
              class="p-3"
              message="No se pudieron cargar los ejemplares"
              (retry)="copies.reload()"
            />
          } @else if (!copies.loaded()) {
            <ul role="status" aria-label="Cargando ejemplares" [class]="list">
              @for (i of placeholders; track i) {
                <li [class]="row">
                  <div hlmSkeleton class="size-4 rounded-sm"></div>
                  <div class="flex min-w-0 flex-col items-start gap-0.5">
                    <div hlmSkeleton class="h-4 w-40"></div>
                    <div hlmSkeleton class="h-3 w-24"></div>
                  </div>
                  <div hlmSkeleton class="h-4 w-24"></div>
                </li>
              }
            </ul>
          } @else if (items().length) {
            <!-- Con otra búsqueda en camino se ven los resultados anteriores, atenuados. -->
            <ul
              aria-label="Ejemplares de la biblioteca"
              class="transition-opacity"
              [class]="list + (copies.isLoading() ? ' opacity-50 delay-200' : ' delay-0')"
              [attr.aria-busy]="copies.isLoading()"
            >
              @for (c of items(); track c.id) {
                @let checked = selected().has(c.id);
                <li [class]="checked ? selectedRow : row">
                  <input
                    type="checkbox"
                    class="size-4 cursor-pointer rounded-sm accent-primary focus-ring"
                    [attr.aria-label]="'Seleccionar #' + c.id"
                    [checked]="checked"
                    (change)="toggle(c)"
                  />
                  <app-copy-title
                    [bookId]="c.bookId"
                    [title]="c.bookTitle"
                    [label]="shownLabel(c)"
                    [isbn]="c.isbn"
                    [highlight]="c.id"
                    [from]="from"
                  >
                    <span
                      hlmBadge
                      variant="outline"
                      class="shrink-0 px-1.5 font-normal text-muted-foreground tabular-nums"
                      >#{{ c.id }}</span
                    >
                  </app-copy-title>
                  <span
                    class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
                    title="Estante"
                  >
                    <ng-icon [svg]="icons.shelf" class="shrink-0" aria-hidden="true" />
                    <span class="sr-only">Estante:</span>
                    <span class="truncate">{{ c.shelf.name }}</span>
                  </span>
                </li>
              }
              @if (copies.hasMore()) {
                <li class="col-span-full">
                  <app-load-more #end [list]="copies" />
                </li>
              }
            </ul>
          } @else {
            @if (query() || shelf()) {
              <!-- Grid para que ocupe todo el alto de la lista. -->
              <div class="grid h-full p-3">
                <app-empty-state
                  title="Sin resultados"
                  description="Prueba con otra búsqueda o quita algún filtro."
                  [icon]="emptyIcon"
                />
              </div>
            } @else {
              <p class="p-3 text-sm text-muted-foreground">
                No hay ejemplares disponibles en la biblioteca.
              </p>
            }
          }
        </div>
      </section>

      <!-- Al lado, si hay ancho; si no, encima de la lista. -->
      <section
        aria-labelledby="selected-heading"
        class="order-first flex max-h-[min(24rem,40dvh)] shrink-0 flex-col rounded-md border bg-card @4xl/main:order-none @4xl/main:max-h-none @4xl/main:w-104 @5xl/main:w-128"
      >
        <header class="flex shrink-0 items-center gap-2 px-4 py-3">
          <h2 id="selected-heading" class="font-medium">Seleccionados</h2>
          <span class="text-sm text-muted-foreground tabular-nums">{{ selected().size }}</span>
        </header>
        <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
        @if (selectedCopies().length) {
          <ul
            class="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3"
            aria-label="Ejemplares seleccionados"
          >
            @for (c of selectedCopies(); track c.id) {
              <li
                class="flex items-center gap-2 rounded-md border bg-muted/10 py-1.5 ps-3 pe-1 text-sm"
              >
                <app-copy-title
                  class="flex-1"
                  [bookId]="c.bookId"
                  [title]="c.bookTitle"
                  [label]="shownLabel(c)"
                  [isbn]="c.isbn"
                  [highlight]="c.id"
                  [from]="from"
                >
                  <span
                    hlmBadge
                    variant="outline"
                    class="shrink-0 px-1.5 font-normal text-muted-foreground tabular-nums"
                    >#{{ c.id }}</span
                  >
                </app-copy-title>
                <!-- El estante, en un tooltip: aquí no cabe. -->
                <span
                  class="flex shrink-0 rounded-sm text-muted-foreground focus-ring"
                  tabindex="0"
                  [attr.aria-label]="'Estante: ' + c.shelf.name"
                  [hlmTooltip]="c.shelf.name"
                >
                  <ng-icon [svg]="icons.shelf" aria-hidden="true" />
                </span>
                <button
                  hlmBtn
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  class="size-7 shrink-0"
                  [attr.aria-label]="'Quitar #' + c.id"
                  (click)="toggle(c)"
                >
                  <ng-icon [svg]="icons.remove" aria-hidden="true" />
                </button>
              </li>
            }
          </ul>
        } @else {
          <!-- Tras la salida, el aviso, hasta que pasa un rato o se marca otro. -->
          <div
            role="status"
            class="flex flex-1 items-center justify-center px-4 py-6 text-center text-sm text-muted-foreground"
          >
            @if (lastExit(); as e) {
              <p class="flex items-center gap-2 text-foreground">
                <ng-icon [svg]="icons.done" class="shrink-0 text-reliable" aria-hidden="true" />
                <span>
                  {{ e.count === 1 ? 'Salió' : 'Salieron' }} {{ copyCount(e.count) }} por
                  <span class="font-medium">{{ reasons[e.reason].toLowerCase() }}</span>.
                  <a
                    class="rounded-sm underline underline-offset-4 focus-ring"
                    [routerLink]="['/inventario', e.movementId]"
                    >Ver movimiento</a
                  >
                </span>
              </p>
            } @else {
              <p>Marca ejemplares de la lista para sacarlos del inventario.</p>
            }
          </div>
        }
        <footer class="flex shrink-0 gap-2 border-t px-4 py-3">
          <button
            hlmBtn
            type="button"
            variant="outline"
            size="sm"
            [disabled]="!selected().size"
            (click)="clearSelection()"
          >
            Limpiar
          </button>
          <!-- El tooltip va fuera para que salga también desactivado. -->
          <span class="flex flex-1" [hlmTooltip]="blocked()">
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="destructive"
              class="flex-1"
              [disabled]="!selected().size || !!blocked()"
              (click)="exit()"
            >
              <ng-icon [svg]="icons.exit" strokeWidth="2.75" />
              Registrar salida
            </button>
          </span>
        </footer>
      </section>
    </div>
  `,
})
export class StockExitPage {
  /** Sin resultados de la búsqueda, como en las listas (ver `ListPage`). */
  protected readonly emptyIcon = lucideSearchX;
  private readonly service = inject(LabelService);
  private readonly shelves = inject(ShelfService);
  private readonly library = inject(WorkingLibrary);
  private readonly session = inject(Session);
  private readonly dialog = inject(HlmDialogService);

  protected readonly search = signal('');
  private readonly typed = debounced(computed(() => this.search().trim()));
  /** Al vaciarla no espera a la pausa. */
  protected readonly query = computed(() => (this.search().trim() ? this.typed() : ''));
  /** Al cambiar de biblioteca, ninguno: los estantes son de cada una. */
  protected readonly shelf = linkedSignal<unknown, Option | undefined>({
    source: this.library.current,
    computation: () => undefined,
  });
  /** Las de la biblioteca de trabajo, la general primero, buscadas aquí. */
  protected readonly shelfOptions = async (search: string): Promise<Option[]> => {
    const library = this.library.current();
    if (!library) return [];
    const shelves = await this.shelves.all(library);
    return matching(
      shelves.map((s) => ({ id: s.id, label: s.name })),
      search,
    );
  };

  private readonly end = viewChild('end', { read: ElementRef<HTMLElement> });
  /**
   * Solo los disponibles: los prestados salen al resolver su préstamo. Mientras se busca o
   * filtra se quedan los anteriores, en vez del esqueleto.
   */
  protected readonly copies = pagedList({
    criteria: () => {
      const library = this.library.current();
      const shelf = this.shelf();
      return (
        library && {
          library,
          search: this.query(),
          shelf: shelf && { id: shelf.id, name: shelf.label },
          available: true,
        }
      );
    },
    load: (params) => this.service.copies(params),
    end: this.end,
    keep: (previous, next) => previous.library === next.library,
  });

  /**
   * Los marcados, por id, en el orden en que se marcaron. Se quedan al buscar o filtrar;
   * al cambiar de biblioteca, ninguno.
   */
  protected readonly selected = linkedSignal<unknown, ReadonlyMap<number, LabelCopy>>({
    source: this.library.current,
    computation: () => new Map(),
  });
  protected readonly selectedCopies = computed(() => [...this.selected().values()]);

  private readonly arrivalQuery = inject(ActivatedRoute).snapshot.queryParamMap;
  /** El motivo con el que se llegó (`?motivo=`), ya elegido al registrar la salida. */
  private readonly arrivalReason = EXIT_REASONS.find((r) => r === this.arrivalQuery.get('motivo'));
  /** El ejemplar con el que se llegó (`?ejemplar=`), p. ej. desde un libro o un estante. */
  private readonly arrival = resource({
    params: () => {
      const library = this.library.current();
      const copyId = Number(this.arrivalQuery.get('ejemplar')) || undefined;
      return library && copyId ? { library, copyId } : undefined;
    },
    loader: ({ params }) => this.service.copy(params.library, params.copyId),
  });
  /** Solo si está disponible, como los de la lista. */
  private readonly arrived = computed(() => {
    const copy = this.arrival.hasValue() ? this.arrival.value() : undefined;
    return copy && !copy.onLoan ? copy : undefined;
  });
  /**
   * La lista, con el de `?ejemplar=` primero para encontrarlo fácil, mientras entre en la
   * búsqueda y el estante.
   */
  protected readonly items = computed(() => {
    const items = this.copies.items();
    const arrived = this.arrived();
    const shelf = this.shelf();
    if (!arrived || this.query() || (shelf && shelf.id !== arrived.shelf.id)) return items;
    return [arrived, ...items.filter((c) => c.id !== arrived.id)];
  });
  /** La última salida, en el aviso del panel. */
  protected readonly lastExit = signal<ExitedCopies | undefined>(undefined);
  private lastExitTimer?: ReturnType<typeof setTimeout>;
  protected readonly copyCount = (n: number) => plural(n, 'ejemplar', 'ejemplares');
  /** Por qué no se puede registrar, en el tooltip del botón. SpringLMS solo deja al bibliotecario. */
  protected readonly blocked = computed(() =>
    this.session.account()?.role !== 'LIBRARIAN'
      ? 'Solo el bibliotecario puede registrar salidas'
      : this.selected().size > MAX_EXITED
        ? `Pueden salir hasta ${MAX_EXITED} a la vez`
        : null,
  );

  /** Las migas que la página del libro pone delante: vuelven aquí. */
  protected readonly from: Crumb[] = [
    { label: 'Movimientos', link: '/inventario', icon: lucideClipboardClock },
    { label: 'Salida', link: '/inventario/salida', icon: lucidePackageMinus },
  ];
  protected readonly reasons = MOVEMENT_REASONS;
  protected readonly shownLabel = shownLabel;
  protected readonly placeholders = [1, 2, 3];
  /** Como la de tejuelos: casilla, título (con el número; tejuelo debajo) y estante. */
  protected readonly list = `${COPY_LIST} grid-cols-[auto_minmax(0,1fr)_minmax(0,auto)] content-start gap-x-4`;
  protected readonly row = COPY_ROW;
  protected readonly selectedRow = SELECTED_COPY_ROW;
  protected readonly icons = {
    exit: lucidePackageMinus,
    shelf: lucideShelvingUnit,
    search: lucideSearch,
    remove: lucideX,
    done: lucideCircleCheck,
  };

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Movimientos', link: '/inventario', icon: lucideClipboardClock },
      { label: 'Salida', icon: lucidePackageMinus },
    ]);
    // El de `?ejemplar=`, ya marcado al llegar; una sola vez.
    const marked = effect(() => {
      const copy = this.arrived();
      if (!copy) return;
      untracked(() => this.selected.update((map) => new Map(map).set(copy.id, copy)));
      marked.destroy();
    });
  }

  protected toggle(copy: LabelCopy) {
    this.lastExit.set(undefined);
    this.selected.update((map) => {
      const next = new Map(map);
      if (!next.delete(copy.id)) next.set(copy.id, copy);
      return next;
    });
  }

  protected clearSelection() {
    this.selected.set(new Map());
  }

  /** Elige el motivo en un diálogo; si salieron, vacía la selección, recarga la lista y avisa. */
  protected exit() {
    const library = this.library.current();
    if (!library) return;
    this.dialog
      .open(ExitCopiesDialog, {
        closeLabel: 'Cerrar',
        context: {
          library,
          copyIds: [...this.selected().keys()],
          reason: this.arrivalReason,
        } satisfies ExitCopiesDialogData,
      })
      .closed$.subscribe((result) => {
        const exited = result as ExitedCopies | undefined;
        if (!exited) return;
        this.clearSelection();
        this.copies.reload();
        this.lastExit.set(exited);
        clearTimeout(this.lastExitTimer);
        this.lastExitTimer = setTimeout(() => this.lastExit.set(undefined), NOTICE_MS);
      });
  }
}
