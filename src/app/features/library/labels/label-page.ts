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
import { ActivatedRoute } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBrushCleaning,
  lucideLibrary,
  lucidePrinter,
  lucideSearch,
  lucideSearchX,
  lucideTag,
  lucideTags,
  lucideX,
} from '@ng-icons/lucide';
import { saver } from '../../../shared/forms/saver';
import { EmptyState } from '../../../shared/ui/empty-state';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { setBreadcrumbs, type Crumb } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { FilterButton, FilterChip } from '../../../shared/ui/filter-button';
import { LoadMore } from '../../../shared/ui/load-more';
import { OverflowRow } from '../../../shared/ui/overflow-row';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
import { CopyTitle } from '../copies/copy-title';
import {
  COPY_LIST,
  COPY_ROW,
  SELECTED_COPY_ROW,
  shownLabel,
  type LabelState,
} from '../copies/copy';
import { WorkingLibrary } from '../working-library';
import {
  LABEL_STATES,
  LABEL_STATUSES,
  labelError,
  type LabelCopy,
  type LabelFilters,
  type LabelStats,
} from './label';
import { LabelFilterPanel, type LabelFilterPanelData } from './label-filter-panel';
import { MarkPlacedDialog, type MarkPlacedDialogData } from './mark-placed-dialog';
import { LabelService } from './label.service';

/** Sin estado, todos; los demás, desde el diálogo. */
const INLINE_STATES: (LabelState | undefined)[] = [undefined, 'UNLABELLED', 'OUTDATED'];
const FILTERS = INLINE_STATES.map((state) => ({
  label: state ? LABEL_STATES[state] : 'Todos',
  state,
}));

/**
 * Filtros del diálogo, con su nombre y su valor en los chips (sin valor, no está puesto).
 * El estado lleva chip solo si no es el de un botón de la lista.
 */
const PANEL_FILTERS: {
  key: keyof LabelFilters;
  name: string;
  label: (f: LabelFilters) => string | undefined;
}[] = [
  {
    key: 'state',
    name: 'Tejuelo',
    label: (f) => (INLINE_STATES.includes(f.state) ? undefined : LABEL_STATES[f.state!]),
  },
  { key: 'shelf', name: 'Estantería', label: (f) => f.shelf?.name },
];

/** Tejuelos de la biblioteca (`libros/tejuelos`): los que faltan imprimir o actualizar. */
@Component({
  selector: 'app-label-page',
  imports: [
    EmptyState,
    HlmBadgeImports,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    CopyTitle,
    FilterButton,
    FilterChip,
    LoadMore,
    OverflowRow,
    NgIcon,
    PageHeader,
    RetryAlert,
    StatList,
    StatusBadge,
    ToggleChip,
  ],
  // Hasta el borde inferior de la pantalla; la página queda fija y cada lista lleva su propio
  // scroll.
  host: { class: 'flex min-h-0 flex-1 flex-col gap-5 -mb-6 md:-mb-10' },
  template: `
    <app-page-header
      class="pt-2 md:pt-3 [&_p]:mt-1.5"
      title="Tejuelos"
      description="Imprime los tejuelos de los ejemplares y actualiza los desactualizados."
      [icon]="icons.labels"
    >
      <!-- Cifras de la biblioteca, sin filtros; si fallan, no se muestran. -->
      @if (!stats.error()) {
        <app-stat-list label="Resumen de tejuelos" [stats]="statCards" [values]="stats.value()" />
      }
    </app-page-header>

    <!-- Hasta el borde inferior de la pantalla, como la lista de las otras páginas. -->
    <div
      class="-mx-6 flex min-h-0 flex-1 flex-col gap-5 border-t bg-surface px-6 pt-7 pb-5 md:-mx-10 md:px-10 @4xl/main:flex-row"
    >
      <section
        aria-label="Ejemplares"
        class="@container flex min-h-0 min-w-0 flex-1 flex-col rounded-md border bg-card"
      >
        <header class="flex shrink-0 flex-wrap items-start gap-3 px-4 py-3">
          <div
            class="flex min-w-0 flex-1 items-center gap-2 py-0.5"
            role="group"
            aria-label="Filtros"
          >
            <ul class="flex shrink-0 gap-2">
              <li class="flex">
                <app-filter-button [count]="activeFilters()" (opened)="openFilters()" />
              </li>
              <!--
                Con el buscador en la misma línea y poco ancho (el menú lateral expandido), «Todos»
                no cabe: se oculta y se vuelve a todos pulsando otra vez el filtro activo.
              -->
              @for (filter of inlineFilters; track filter.label) {
                @let pressed = filters().state === filter.state;
                <li [class]="filter.state ? 'flex' : 'flex @2xl:@max-3xl:hidden'">
                  <button
                    hlmBadge
                    type="button"
                    variant="outline"
                    appToggleChip
                    [pressed]="pressed"
                    [attr.aria-pressed]="pressed"
                    (click)="applyFilter({ state: pressed ? undefined : filter.state })"
                  >
                    {{ filter.label }}
                  </button>
                </li>
              }
            </ul>
            <!--
              Los del diálogo que estén puestos, en lo que quede de la línea; los que no caben, en
              el contador. Clic en uno lo quita.
            -->
            @if (chips().length) {
              <ul appOverflowRow class="flex-1 gap-2" aria-label="Filtros activos">
                @for (chip of chips(); track chip.key) {
                  <li class="flex min-w-0">
                    <app-filter-chip
                      [name]="chip.name"
                      [label]="chip.label"
                      (removed)="removeFilter(chip.key)"
                    />
                  </li>
                }
              </ul>
            }
          </div>
          <div hlmInputGroup class="order-first h-8 w-full shrink-0 @2xl:w-96">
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
                  <div hlmSkeleton class="h-5 w-20 rounded-md"></div>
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
                  <app-status-badge name="Tejuelo" [status]="labelStatuses[c.label.state]" />
                </li>
              }
              @if (copies.hasMore()) {
                <li class="col-span-full">
                  <app-load-more #end [list]="copies" />
                </li>
              }
            </ul>
          } @else {
            @if (query() || filters().state || filters().shelf) {
              <!-- Grid para que ocupe todo el alto de la lista. -->
              <div class="grid h-full p-3">
                <app-empty-state
                  title="Sin resultados"
                  description="Prueba con otra búsqueda o quita algún filtro."
                  [icon]="emptyIcon"
                />
              </div>
            } @else {
              <p class="p-3 text-sm text-muted-foreground">No hay ejemplares en la biblioteca.</p>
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
          @if (selected().size) {
            <button
              hlmBtn
              type="button"
              variant="ghost"
              size="icon-sm"
              class="ms-auto size-7"
              aria-label="Limpiar"
              hlmTooltip="Limpiar"
              (click)="clearSelection()"
            >
              <ng-icon [svg]="icons.clear" />
            </button>
          }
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
                @let status = labelStatuses[c.label.state];
                <span
                  class="flex shrink-0 rounded-sm focus-ring"
                  tabindex="0"
                  [class]="status.color"
                  [attr.aria-label]="'Tejuelo: ' + status.label"
                  [hlmTooltip]="status.label"
                >
                  <ng-icon [svg]="status.icon" aria-hidden="true" />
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
          <p
            class="flex flex-1 items-center justify-center px-4 py-6 text-center text-sm text-muted-foreground"
          >
            Marca ejemplares de la lista para imprimir o actualizar sus tejuelos.
          </p>
        }
        @if (printing.error(); as message) {
          <p role="alert" class="border-t px-4 py-2 text-sm text-destructive">{{ message }}</p>
        }
        <footer class="flex shrink-0 gap-2 border-t px-4 py-3">
          <button
            hlmBtn
            type="button"
            size="sm"
            class="flex-1"
            [disabled]="!selected().size || printing.saving()"
            [attr.aria-busy]="printing.saving()"
            (click)="print()"
          >
            <ng-icon [svg]="icons.print" strokeWidth="2.75" />
            Imprimir
          </button>
          <!-- El tooltip va fuera para que salga también desactivado. -->
          <span class="flex flex-1" [hlmTooltip]="updateHint">
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="outline"
              class="flex-1"
              [disabled]="!selected().size || printing.saving()"
              (click)="markPlaced()"
            >
              <ng-icon [svg]="icons.update" strokeWidth="2.75" />
              Actualizar
            </button>
          </span>
        </footer>
      </section>
    </div>
  `,
})
export class LabelPage {
  /** Sin resultados de la búsqueda, como en las listas (ver `ListPage`). */
  protected readonly emptyIcon = lucideSearchX;
  private readonly service = inject(LabelService);
  private readonly library = inject(WorkingLibrary);
  private readonly dialog = inject(HlmDialogService);

  protected readonly inlineFilters = FILTERS;
  /** El ejemplar con el que se llegó (`?ejemplar=`), p. ej. desde un libro o un estante. */
  private readonly arrivalId =
    Number(inject(ActivatedRoute).snapshot.queryParamMap.get('ejemplar')) || undefined;
  /**
   * Al entrar, los sin etiquetar: los que faltan imprimir. Con un ejemplar, sin filtro, para
   * que salga en la lista sea cual sea su estado.
   */
  protected readonly filters = signal<LabelFilters>(this.arrivalId ? {} : { state: 'UNLABELLED' });
  protected readonly chips = computed(() => {
    const f = this.filters();
    return PANEL_FILTERS.flatMap(({ key, name, label }) => {
      const value = label(f);
      return value ? [{ key, name, label: value }] : [];
    });
  });
  protected readonly activeFilters = computed(() => this.chips().length);

  /** Cifras de la biblioteca de trabajo, en la cabecera. */
  protected readonly stats = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.service.stats(params),
  });
  protected readonly statCards: Stat<keyof LabelStats>[] = (
    ['LABELLED', 'UNLABELLED', 'OUTDATED'] as const
  ).map((key) => ({ key, label: LABEL_STATES[key], icon: LABEL_STATUSES[key].icon }));
  protected readonly search = signal('');
  private readonly typed = debounced(computed(() => this.search().trim()));
  /** Al vaciarla no espera a la pausa. */
  protected readonly query = computed(() => (this.search().trim() ? this.typed() : ''));
  private readonly end = viewChild('end', { read: ElementRef<HTMLElement> });
  /** Mientras se busca o filtra se quedan los anteriores, en vez del esqueleto. */
  protected readonly copies = pagedList({
    criteria: () => {
      const library = this.library.current();
      return library && { ...this.filters(), library, search: this.query() };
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

  private readonly arrival = resource({
    params: () => {
      const library = this.library.current();
      const copyId = this.arrivalId;
      return library && copyId ? { library, copyId } : undefined;
    },
    loader: ({ params }) => this.service.copy(params.library, params.copyId),
  });
  /**
   * La lista, con el de `?ejemplar=` primero para encontrarlo fácil, mientras entre en la
   * búsqueda y los filtros.
   */
  protected readonly items = computed(() => {
    const items = this.copies.items();
    const arrived = this.arrival.hasValue() ? this.arrival.value() : undefined;
    const { state, shelf } = this.filters();
    if (
      !arrived ||
      this.query() ||
      (state && state !== arrived.label.state) ||
      (shelf && shelf.id !== arrived.shelf.id)
    ) {
      return items;
    }
    return [arrived, ...items.filter((c) => c.id !== arrived.id)];
  });

  protected readonly printing = saver();

  /** Las migas que la página del libro pone delante: vuelven aquí. */
  protected readonly from: Crumb[] = [
    { label: 'Tejuelos', link: '/libros/tejuelos', icon: lucideTags },
  ];
  protected readonly shownLabel = shownLabel;
  protected readonly labelStatuses = LABEL_STATUSES;
  protected readonly updateHint = `Marca los seleccionados como «${LABEL_STATUSES.LABELLED.label}»`;
  protected readonly placeholders = [1, 2, 3];
  /** Como la de un estante, sin acciones: casilla, título (con el número; tejuelo debajo) y estado del tejuelo. */
  protected readonly list = `${COPY_LIST} grid-cols-[auto_minmax(0,1fr)_auto] content-start gap-x-4`;
  protected readonly row = COPY_ROW;
  protected readonly selectedRow = SELECTED_COPY_ROW;
  protected readonly icons = {
    labels: lucideTags,
    print: lucidePrinter,
    update: lucideTag,
    search: lucideSearch,
    remove: lucideX,
    clear: lucideBrushCleaning,
  };

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Libros', link: '/libros', icon: lucideLibrary },
      { label: 'Tejuelos', icon: lucideTags },
    ]);
    // El de `?ejemplar=`, ya marcado al llegar; una sola vez, no al recargarlo.
    const marked = effect(() => {
      const copy = this.arrival.hasValue() ? this.arrival.value() : undefined;
      if (!copy) return;
      untracked(() => this.selected.update((map) => new Map(map).set(copy.id, copy)));
      marked.destroy();
    });
  }

  protected toggle(copy: LabelCopy) {
    this.selected.update((map) => {
      const next = new Map(map);
      if (!next.delete(copy.id)) next.set(copy.id, copy);
      return next;
    });
  }

  protected clearSelection() {
    this.selected.set(new Map());
  }

  /**
   * Abre el PDF de los seleccionados en otra pestaña. La pestaña se abre antes de pedirlo,
   * dentro del clic, para que el navegador no la bloquee.
   */
  protected async print() {
    const library = this.library.current();
    if (!library) return;
    const tab = window.open('', '_blank');
    let pdf: Blob | undefined;
    const printed = await this.printing.run(
      async () => (pdf = await this.service.sheet(library, [...this.selected().keys()])),
      labelError,
    );
    if (!printed || !pdf) {
      tab?.close();
      return;
    }
    const url = URL.createObjectURL(pdf);
    if (tab) tab.location.href = url;
    else window.open(url, '_blank');
    // La pestaña ya lo cargó; si se queda abierta mucho, sigue mostrándolo.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  /** Pide confirmación para marcarlos como etiquetados; hecho, los quita de la selección. */
  protected markPlaced() {
    const library = this.library.current();
    if (!library) return;
    this.dialog
      .open(MarkPlacedDialog, {
        closeLabel: 'Cerrar',
        context: { library, copies: this.selectedCopies() } satisfies MarkPlacedDialogData,
      })
      .closed$.subscribe((placed) => {
        if (!placed) return;
        this.clearSelection();
        this.copies.reload();
        this.arrival.reload();
        this.stats.reload();
      });
  }

  protected applyFilter(patch: LabelFilters) {
    this.filters.update((f) => ({ ...f, ...patch }));
  }

  protected removeFilter(key: keyof LabelFilters) {
    this.applyFilter({ [key]: undefined });
  }

  protected openFilters() {
    this.dialog.open(LabelFilterPanel, {
      closeLabel: 'Cerrar',
      context: { filters: this.filters } satisfies LabelFilterPanelData,
    });
  }
}
