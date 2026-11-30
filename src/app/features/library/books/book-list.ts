import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideCircleAlert,
  lucideLibraryBig,
  lucideLoaderCircle,
  lucidePlus,
  lucideSearch,
  lucideSearchX,
  lucideSlidersHorizontal,
  lucideCircleX,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { TopBarActions } from '../../../layout/top-bar-actions';
import type { Option, Sort, SortOption } from '../../../shared/models';
import { debounced } from '../../../shared/utils/debounced';
import type { BookListItem, BookSort } from './book';
import { BOOK_COLUMNS, BookItem } from './book-item';
import { BookService } from './book.service';
import { WorkingLibrary } from '../working-library';
import {
  FilterPanel,
  toBookParams,
  type CatalogFilters,
  type FilterPanelData,
} from './filters/filter-panel';
import { QuickFilter } from './filters/quick-filter';

const PAGE_SIZE = 20;
/** Distancia al final de la lista (px) a la que se pide la siguiente página. */
const END_THRESHOLD = 80;
/** Espera antes de pedirla: muestra el loader y espacia las llamadas al hacer scroll. */
const MORE_DELAY = 500;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const SORTS: SortOption<BookSort>[] = [
  { key: 'title', label: 'Título', defaultDir: 'asc' },
  // Por el autor principal (primer escritor).
  { key: 'author', label: 'Autor', defaultDir: 'asc' },
  { key: 'publisher', label: 'Editorial', defaultDir: 'asc' },
];

type QuickKey = 'author' | 'publisher' | 'category' | 'subcategory';

/** Las opciones cuyo nombre contiene `search`, sin distinguir mayúsculas ni tildes. */
const matching = (options: Option[], search: string) => {
  const fold = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const term = fold(search);
  return options.filter((o) => fold(o.label).includes(term));
};

/** Nombre de cada filtro en la barra de filtros aplicados. */
const FILTER_NAMES: [keyof CatalogFilters, string][] = [
  ['author', 'Autor'],
  ['series', 'Serie'],
  ['publisher', 'Editorial'],
  ['collection', 'Colección'],
  ['category', 'Categoría'],
  ['subcategory', 'Subcategoría'],
];

@Component({
  selector: 'app-book-list',
  imports: [
    BookItem,
    HlmBadgeImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmInputGroupImports,
    HlmItemImports,
    HlmSkeletonImports,
    NgIcon,
    PageHeader,
    QuickFilter,
    RouterLink,
    TopBarActions,
  ],
  // Con libros, sin el padding inferior del layout: la lista llega al borde de
  // la pantalla. Sin libros (o con error) se queda, para que el aviso respire.
  host: {
    class: 'flex min-h-0 flex-1 flex-col gap-6',
    '[class.-mb-5]': 'showList()',
    '[class.md:-mb-8]': 'showList()',
  },
  template: `
    <!-- Cabecera y filtros aplicados, juntos; el resto de secciones, más separadas. -->
    <div class="flex flex-col gap-5">
      <app-page-header
        title="Libros"
        description="Busca en el catálogo de la biblioteca y consulta los ejemplares de cada libro."
      >
        <!-- Buscador y filtro a la derecha del título; en pantallas estrechas bajan a su propia fila. -->
        <div class="flex w-full items-center gap-3 self-end @2xl/main:ms-auto @2xl/main:w-auto">
          <div hlmInputGroup class="min-w-0 flex-1 @2xl/main:w-96 @2xl/main:flex-none">
            <input
              #searchBox
              hlmInputGroupInput
              type="search"
              aria-label="Buscar libros"
              placeholder="Buscar por título, autor, editorial, serie..."
              [value]="search()"
              (input)="search.set(searchBox.value)"
            />
            <div hlmInputGroupAddon>
              <ng-icon [svg]="icons.search" />
            </div>
          </div>

          <button
            hlmBtn
            type="button"
            variant="outline"
            size="icon"
            class="relative shrink-0"
            [attr.aria-label]="
              activeFilters() > 0 ? 'Filtros (' + activeFilters() + ' activos)' : 'Filtros'
            "
            title="Filtros"
            (click)="openFilters()"
          >
            <ng-icon [svg]="icons.filters" />
            @if (activeFilters() > 0) {
              <span
                hlmBadge
                aria-hidden="true"
                class="absolute -end-1.5 -top-1.5 h-4 min-w-4 px-1 tabular-nums"
              >
                {{ activeFilters() }}
              </span>
            }
          </button>
        </div>
      </app-page-header>

      <ng-template appTopBarActions>
        <a hlmBtn size="sm" routerLink="nuevo">
          <ng-icon [svg]="icons.add" />
          Registrar
        </a>
      </ng-template>

      <!--
        Filtros rápidos, cada uno en su sitio esté puesto o no, y tras ellos el
        resto de los aplicados (clic en uno lo quita).
      -->
      <ul class="flex flex-wrap gap-2" aria-label="Filtros">
        @for (q of quickFilters; track q.key) {
          <li class="flex max-w-full">
            <app-quick-filter
              [name]="q.name"
              [value]="filters()[q.key]"
              [fetchOptions]="q.fetch"
              [emptyText]="
                q.key === 'subcategory' && !filters().category
                  ? 'Elige antes una categoría.'
                  : undefined
              "
              (picked)="setFilter(q.key, $event)"
              (cleared)="removeFilter(q.key)"
            />
          </li>
        }
        @for (chip of chips(); track chip.key) {
          @if (!isQuick(chip.key)) {
            <li>
              <button
                hlmBadge
                type="button"
                variant="outline"
                class="h-7 max-w-full px-3 text-sm hover:bg-accent hover:text-accent-foreground"
                [attr.aria-label]="'Quitar filtro ' + chip.name + ': ' + chip.label"
                (click)="removeFilter(chip.key)"
              >
                <ng-icon [svg]="icons.remove" class="text-muted-foreground" aria-hidden="true" />
                <span class="text-muted-foreground">{{ chip.name }}:</span>
                <span class="truncate">{{ chip.label }}</span>
              </button>
            </li>
          }
        }
      </ul>
    </div>

    @if (books.error()) {
      <div hlmEmpty role="alert" class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.error" /></div>
          <div hlmEmptyTitle>No se pudo cargar la lista</div>
          <div hlmEmptyDescription>Revisa tu conexión e inténtalo de nuevo.</div>
        </div>
        <div hlmEmptyContent>
          <button hlmBtn type="button" variant="outline" (click)="books.reload()">
            Reintentar
          </button>
        </div>
      </div>
    } @else if (showList()) {
      <!-- La lista ocupa todo el alto que queda, aunque tenga pocas filas. -->
      <div class="flex min-h-0 flex-1 gap-6">
        <!--
          Cabecera y tarjetas en una misma columna. Si no cabe en el alto que queda,
          se encoge y las tarjetas hacen scroll (solo vertical, sin barra visible)
          bajo la cabecera, que se queda fija.
          Las listas son \`relative\` para que los \`sr-only\` (absolutos) de las filas
          queden dentro de su scroll y no alarguen el de la página.
        -->
        <div class="flex min-h-0 min-w-0 flex-1 flex-col">
          <div class="flex min-h-0 flex-1 flex-col gap-4">
            <!-- La cabecera sigue visible al cargar para que no salte al reordenar. -->
            @if (showHeader) {
              <div
                [class]="
                  cols.row +
                  ' shrink-0 rounded-md border bg-card px-4 py-3 text-sm font-medium text-muted-foreground'
                "
              >
                @for (o of sorts; track o.key) {
                  <span [class]="sortCols[o.key]">
                    <button
                      type="button"
                      class="flex w-fit items-center gap-1 hover:text-foreground"
                      [class.text-foreground]="sort().by === o.key"
                      (click)="sortBy(o)"
                    >
                      {{ o.label }}
                      @if (sort().by === o.key) {
                        <ng-icon [svg]="sort().dir === 'asc' ? icons.asc : icons.desc" />
                        <span class="sr-only">
                          {{ sort().dir === 'asc' ? '(orden ascendente)' : '(orden descendente)' }}
                        </span>
                      }
                    </button>
                  </span>
                }
                <span [class]="cols.copies">Ejemplares</span>
              </div>
            }
            @if (books.isLoading() || library.libraries.isLoading()) {
              <ul
                role="status"
                aria-label="Cargando"
                class="relative no-scrollbar grid min-h-0 flex-1 grid-cols-1 content-start gap-8 overflow-x-hidden overflow-y-auto pb-5 md:pb-8 @2xl/main:grid-cols-2"
              >
                @for (i of placeholders; track i) {
                  <!-- Las tres líneas de la tarjeta, con sus mismas medidas. -->
                  <li [class]="cardCell + ' flex-col gap-4 rounded-md border bg-card p-5'">
                    <div class="flex h-5.5 items-center">
                      <div hlmSkeleton class="h-4 w-2/5"></div>
                    </div>
                    <div class="flex h-5 items-center gap-5">
                      <div hlmSkeleton class="h-3.5 w-32"></div>
                      <div hlmSkeleton class="h-3.5 w-24"></div>
                      <div hlmSkeleton class="h-3.5 w-20"></div>
                    </div>
                    <div class="flex gap-2 border-t pt-4">
                      <div hlmSkeleton class="h-7 w-28 rounded-full"></div>
                      <div hlmSkeleton class="h-7 w-20 rounded-full"></div>
                      <div hlmSkeleton class="h-7 w-16 rounded-full"></div>
                    </div>
                  </li>
                }
              </ul>
            } @else {
              <!-- Las filas de la rejilla miden lo que la tarjeta más alta: sin
                   altura propia (el scroll lo lleva el div), 1fr toma su contenido. -->
              <div
                #list
                class="relative no-scrollbar flex min-h-0 flex-1 flex-col gap-y-8 overflow-x-hidden overflow-y-auto pb-5 md:pb-8"
                (scroll)="onScroll(list)"
              >
                <ul hlmItemGroup class="grid auto-rows-fr grid-cols-1 gap-8 @2xl/main:grid-cols-2">
                  @for (book of items(); track book.id) {
                    <li [class]="cardCell">
                      <app-book-item [book]="book" (filterBy)="toggleFilter($event)" />
                    </li>
                  }
                </ul>
                <!--
                  La siguiente página se pide al llegar al final con el scroll; el
                  botón queda para cuando la lista no llega a tener scroll.
                -->
                @if (hasMore()) {
                  <div
                    role="status"
                    class="flex items-center justify-center gap-3 px-4 py-3 text-sm text-muted-foreground"
                  >
                    @if (more() === 'loading') {
                      <ng-icon [svg]="icons.loading" class="animate-spin" aria-hidden="true" />
                      Cargando más...
                    } @else if (more() === 'error') {
                      No se pudieron cargar más libros
                      <button hlmBtn type="button" variant="outline" size="sm" (click)="loadMore()">
                        Reintentar
                      </button>
                    } @else {
                      <button hlmBtn type="button" variant="outline" size="sm" (click)="loadMore()">
                        Cargar más
                      </button>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </div>
      </div>
    } @else {
      <div hlmEmpty class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.empty" /></div>
          <div hlmEmptyTitle>Sin resultados</div>
          <div hlmEmptyDescription>Prueba con otra búsqueda o quita algún filtro.</div>
        </div>
      </div>
    }
  `,
})
export class BookList {
  private readonly service = inject(BookService);
  protected readonly library = inject(WorkingLibrary);
  private readonly dialog = inject(HlmDialogService);

  constructor() {
    setBreadcrumbs(() => [{ label: 'Libros', icon: lucideLibraryBig }]);
  }

  protected readonly sorts = SORTS;
  protected readonly cols = BOOK_COLUMNS;
  /** Visibilidad de cada columna ordenable, igual que en las filas. */
  protected readonly sortCols: Record<BookSort, string> = {
    title: '',
    author: BOOK_COLUMNS.author,
    publisher: BOOK_COLUMNS.publisher,
  };
  protected readonly placeholders = [1, 2, 3, 4, 5, 6];
  /**
   * Celda de cada tarjeta dentro de la grilla (2 columnas o, sin ancho, una).
   * Lo que no cabe se recorta o hace scroll en la tarjeta.
   */
  protected readonly cardCell = 'flex min-w-0';
  /** Cabecera con el orden; oculta mientras se prueban las filas como tarjetas. */
  protected readonly showHeader = false;
  protected readonly icons = {
    add: lucidePlus,
    search: lucideSearch,
    asc: lucideArrowUp,
    desc: lucideArrowDown,
    error: lucideCircleAlert,
    loading: lucideLoaderCircle,
    empty: lucideSearchX,
    filters: lucideSlidersHorizontal,
    remove: lucideCircleX,
  };

  protected readonly search = signal('');
  private readonly query = debounced(this.search);
  protected readonly filters = signal<CatalogFilters>({});
  protected readonly activeFilters = computed(
    () => Object.values(this.filters()).filter((v) => v !== undefined).length,
  );
  /** Un chip por filtro puesto, en el orden del panel. */
  protected readonly chips = computed(() => {
    const f = this.filters();
    return FILTER_NAMES.flatMap(([key, name]) => {
      const value = f[key];
      return value ? [{ key, name, label: value.label }] : [];
    });
  });
  /** Filtros rápidos, delante de los demás aplicados, con sus opciones. */
  protected readonly quickFilters: {
    key: QuickKey;
    name: string;
    fetch: (search: string) => Promise<Option[]>;
  }[] = [
    { key: 'author', name: 'Autor', fetch: (s) => this.service.searchAuthors(s) },
    { key: 'publisher', name: 'Editorial', fetch: (s) => this.service.searchPublishers(s) },
    { key: 'category', name: 'Categoría', fetch: (s) => this.categoryOptions(s) },
    { key: 'subcategory', name: 'Subcategoría', fetch: (s) => this.subcategoryOptions(s) },
  ];
  protected isQuick(key: keyof CatalogFilters): boolean {
    return this.quickFilters.some((q) => q.key === key);
  }

  /** Las categorías se piden una vez y se buscan aquí. */
  private categoryList?: Promise<Option[]>;
  private async categoryOptions(search: string): Promise<Option[]> {
    this.categoryList ??= this.service.categories();
    return matching(await this.categoryList, search);
  }
  private async subcategoryOptions(search: string): Promise<Option[]> {
    const category = this.filters().category;
    return category ? matching(await this.service.subcategories(category.id), search) : [];
  }

  /** Pone un filtro rápido; los que dependen de él se quitan. */
  protected setFilter(key: QuickKey, value: Option) {
    this.filters.update((f) => ({
      ...f,
      [key]: value,
      ...(key === 'author' && { series: undefined }),
      ...(key === 'publisher' && { collection: undefined }),
      ...(key === 'category' && { subcategory: undefined }),
    }));
  }
  protected readonly sort = signal<Sort<BookSort>>({ by: 'title', dir: 'asc' });

  /** Sin biblioteca (aún cargando) no se pide nada. */
  private readonly criteria = computed(() => {
    const library = this.library.current();
    return (
      library && {
        ...toBookParams(this.filters()),
        libraryId: library.id,
        search: this.query(),
        sortBy: this.sort().by,
        sortDir: this.sort().dir,
      }
    );
  });

  /** La primera página. Las siguientes se suman en `extra` y se descartan cuando esta cambia. */
  protected readonly books = resource({
    params: this.criteria,
    loader: ({ params }) => this.service.list({ ...params, limit: PAGE_SIZE, offset: 0 }),
    defaultValue: { items: [], total: 0 },
  });
  private readonly extra = linkedSignal<unknown, BookListItem[]>({
    source: this.books.value,
    computation: () => [],
  });
  protected readonly more = linkedSignal<unknown, 'idle' | 'loading' | 'error'>({
    source: this.books.value,
    computation: () => 'idle',
  });
  protected readonly items = computed(() => [...this.books.value().items, ...this.extra()]);
  /** Lista (o su esqueleto) en vez del aviso de error o de vacío. */
  protected readonly showList = computed(
    () =>
      !this.books.error() &&
      (this.books.isLoading() ||
        this.library.libraries.isLoading() ||
        this.books.value().items.length > 0),
  );
  protected readonly hasMore = computed(() => this.items().length < this.books.value().total);

  /** Cerca del final pide más; no tras un error, para no reintentar solo con cada scroll. */
  protected onScroll(list: HTMLElement) {
    const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < END_THRESHOLD;
    if (atEnd && this.more() === 'idle' && this.hasMore()) this.loadMore();
  }

  protected async loadMore() {
    if (this.more() === 'loading') return;
    const first = this.books.value();
    const criteria = this.criteria();
    if (!criteria) return;
    this.more.set('loading');
    try {
      await delay(MORE_DELAY);
      if (first !== this.books.value()) return;
      const page = await this.service.list({
        ...criteria,
        limit: PAGE_SIZE,
        offset: this.items().length,
      });
      // Si mientras tanto cambió la búsqueda (o se recargó), esta página ya no sirve.
      if (first !== this.books.value()) return;
      // Sin repetidos por si el catálogo cambió entre páginas.
      const seen = new Set(this.items().map((b) => b.id));
      this.extra.update((list) => [...list, ...page.items.filter((b) => !seen.has(b.id))]);
      this.more.set('idle');
    } catch {
      if (first === this.books.value()) this.more.set('error');
    }
  }

  /** En la columna activa invierte el orden; en otra, la elige con su orden por defecto. */
  protected sortBy(option: SortOption<BookSort>) {
    this.sort.update((s) =>
      s.by === option.key
        ? { ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { by: option.key, dir: option.defaultDir },
    );
  }

  /**
   * Filtro pedido desde una fila (autor, serie o colección). Si ya se filtra
   * por ese mismo, lo quita.
   */
  protected toggleFilter(patch: Partial<CatalogFilters>) {
    this.filters.update((f) => {
      const next = { ...f, ...patch };
      for (const key of ['author', 'series', 'collection'] as const) {
        if (patch[key] && patch[key].id === f[key]?.id) next[key] = undefined;
      }
      return next;
    });
  }

  /** Sin categoría la subcategoría no tiene sentido: se va con ella, como en el panel. */
  protected removeFilter(key: keyof CatalogFilters) {
    this.filters.update((f) => ({
      ...f,
      [key]: undefined,
      ...(key === 'category' && { subcategory: undefined }),
    }));
  }

  protected openFilters() {
    this.dialog.open(FilterPanel, {
      closeLabel: 'Cerrar',
      // Sin enfocar el primer campo: abriría la lista de autores.
      autoFocus: 'dialog',
      context: { filters: this.filters } satisfies FilterPanelData,
    });
  }
}
