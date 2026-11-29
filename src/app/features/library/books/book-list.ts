import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideBookCopy,
  lucideCircleAlert,
  lucideLoaderCircle,
  lucidePlus,
  lucideSearch,
  lucideSearchX,
  lucideSlidersHorizontal,
  lucideTags,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { PageHeader } from '../../../layout/page-header';
import type { Sort, SortOption } from '../../../shared/models';
import { debounced } from '../../../shared/utils/debounced';
import type { BookListItem, BookSort } from './book';
import { BookCopies } from './book-copies';
import { BookDetails } from './book-details';
import { BOOK_COLUMNS, BookItem } from './book-item';
import { BookService } from './book.service';
import {
  FilterPanel,
  toBookParams,
  type CatalogFilters,
  type FilterPanelData,
} from './filters/filter-panel';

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

@Component({
  selector: 'app-book-list',
  imports: [
    BookCopies,
    BookDetails,
    BookItem,
    HlmBadgeImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmInputGroupImports,
    HlmItemImports,
    HlmSkeletonImports,
    NgIcon,
    PageHeader,
    RouterLink,
  ],
  host: { class: 'flex min-h-0 flex-1 flex-col gap-6' },
  template: `
    <app-page-header title="Libros" />

    <!-- Más cerca de la cabecera que el resto (el host separa con gap-6). -->
    <div class="-mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
      <div class="flex gap-2">
        <a hlmBtn routerLink="nuevo">
          <ng-icon [svg]="icons.add" />
          Nuevo
        </a>
        <a hlmBtn routerLink="tejuelos" variant="outline">
          <ng-icon [svg]="icons.labels" />
          Tejuelos
        </a>
      </div>

      <div class="ms-auto flex min-w-0 flex-1 gap-2 @2xl/main:w-1/3 @2xl/main:flex-none">
        <button
          hlmBtn
          type="button"
          variant="outline"
          size="icon"
          class="relative"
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

        <div hlmInputGroup class="flex-1">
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
      </div>
    </div>

    @if (books.error()) {
      <!-- Lo de debajo de la barra de acciones va algo más cerca que el gap-6 del host. -->
      <div hlmEmpty role="alert" class="-mt-2 border">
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
    } @else if (books.isLoading() || books.value().items.length) {
      <!--
        Lista y panel de ejemplares lado a lado. Ocupan todo el alto que queda:
        la lista se ajusta a sus filas (hasta ese alto) y el panel lo llena
        siempre, para que no se encoja al buscar o filtrar.
      -->
      <div class="-mt-2 flex min-h-0 flex-1 gap-6">
        <!--
          Cabecera y filas en una misma caja. Si no cabe en el alto que queda, la
          caja se encoge y las filas hacen scroll (solo vertical, sin barra visible)
          bajo la cabecera, que se queda fija.
          Las listas son \`relative\` para que los \`sr-only\` (absolutos) de las filas
          queden dentro de su scroll y no alarguen el de la página.
        -->
        <div class="flex min-h-0 min-w-0 flex-1 flex-col">
          <div class="flex min-h-0 flex-col overflow-hidden rounded-md border">
            <!-- La cabecera sigue visible al cargar para que no salte al reordenar. -->
            @if (showHeader) {
              <div
                [class]="
                  cols.row +
                  ' shrink-0 border-b bg-muted/50 px-4 py-3 text-sm font-medium text-muted-foreground'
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
            @if (books.isLoading()) {
              <ul
                role="status"
                aria-label="Cargando"
                class="relative no-scrollbar flex min-h-0 flex-col divide-y overflow-x-hidden overflow-y-auto"
              >
                @for (i of placeholders; track i) {
                  <li class="flex flex-col gap-3 px-4 py-3">
                    <div hlmSkeleton class="h-5 w-2/5"></div>
                    <div class="flex flex-wrap gap-5">
                      <div hlmSkeleton class="h-4 w-32"></div>
                      <div hlmSkeleton class="h-4 w-24"></div>
                      <div hlmSkeleton class="h-4 w-20"></div>
                    </div>
                  </li>
                }
              </ul>
            } @else {
              <ul
                #list
                hlmItemGroup
                class="relative no-scrollbar min-h-0 gap-0 divide-y overflow-x-hidden overflow-y-auto"
                (scroll)="onScroll(list)"
              >
                @for (book of items(); track book.id) {
                  <li>
                    <app-book-item
                      [book]="book"
                      [selected]="selected()?.id === book.id"
                      (choose)="selected.set(book)"
                      (filterBy)="toggleFilter($event)"
                    />
                  </li>
                }
                <!--
              La siguiente página se pide al llegar al final con el scroll; el
              botón queda para cuando la lista no llega a tener scroll.
            -->
                @if (hasMore()) {
                  <li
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
                  </li>
                }
              </ul>
            }
          </div>
        </div>

        <!-- Sin ancho para los dos, solo la lista. Fondo atenuado: es información secundaria. -->
        @if (showDetails) {
          <section
            aria-label="Ejemplares"
            class="relative hidden min-w-0 flex-1 overflow-hidden rounded-md border bg-muted/50 @4xl/main:block"
          >
            <div class="@container/copies absolute inset-0 no-scrollbar overflow-y-auto">
              @if (selected(); as book) {
                <div class="sticky top-0 z-10 border-b bg-muted px-4 py-3">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h2 class="max-w-full truncate font-semibold">{{ book.title }}</h2>
                    @if (detail.value(); as d) {
                      <ul class="flex flex-wrap gap-1.5" aria-label="Etiquetas">
                        <li>
                          <span hlmBadge variant="outline">
                            {{ d.shared ? 'Catálogo compartido' : 'De la institución' }}
                          </span>
                        </li>
                        @for (t of d.tags; track t) {
                          <li>
                            <span hlmBadge variant="secondary">{{ t }}</span>
                          </li>
                        }
                      </ul>
                    }
                  </div>
                </div>
                <!-- Primero la ficha del libro y debajo sus ejemplares. -->
                <app-book-details [book]="detail" />
                <h3 class="border-y bg-muted px-4 py-2 text-sm font-medium text-muted-foreground">
                  Ejemplares
                </h3>
                <app-book-copies [bookId]="book.id" [count]="book.copies" />
              } @else {
                <div hlmEmpty class="h-full">
                  <div hlmEmptyHeader>
                    <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.copies" /></div>
                    <div hlmEmptyTitle>Ningún libro seleccionado</div>
                    <div hlmEmptyDescription>Selecciona un libro para ver sus ejemplares.</div>
                  </div>
                </div>
              }
            </div>
          </section>
        }
      </div>
    } @else {
      <div hlmEmpty class="-mt-2 border">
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
  private readonly dialog = inject(HlmDialogService);

  protected readonly sorts = SORTS;
  protected readonly cols = BOOK_COLUMNS;
  /** Visibilidad de cada columna ordenable, igual que en las filas. */
  protected readonly sortCols: Record<BookSort, string> = {
    title: '',
    author: BOOK_COLUMNS.author,
    publisher: BOOK_COLUMNS.publisher,
  };
  protected readonly placeholders = [1, 2, 3, 4, 5, 6];
  /** Cabecera con el orden; oculta mientras se prueban las filas como tarjetas. */
  protected readonly showHeader = false;
  /** Panel con la ficha y los ejemplares del libro seleccionado; oculto por ahora. */
  protected readonly showDetails = false;
  protected readonly icons = {
    add: lucidePlus,
    labels: lucideTags,
    search: lucideSearch,
    asc: lucideArrowUp,
    desc: lucideArrowDown,
    error: lucideCircleAlert,
    loading: lucideLoaderCircle,
    empty: lucideSearchX,
    copies: lucideBookCopy,
    filters: lucideSlidersHorizontal,
  };

  protected readonly search = signal('');
  private readonly query = debounced(this.search);
  protected readonly filters = signal<CatalogFilters>({});
  protected readonly activeFilters = computed(
    () => Object.values(this.filters()).filter((v) => v !== undefined).length,
  );
  protected readonly sort = signal<Sort<BookSort>>({ by: 'title', dir: 'asc' });
  /** El libro cuyos ejemplares se ven en el panel. */
  protected readonly selected = signal<BookListItem | null>(null);
  /** Ficha del libro seleccionado. */
  protected readonly detail = resource({
    params: () => this.selected()?.id,
    loader: ({ params }) => this.service.detail(params),
  });

  private readonly criteria = computed(() => ({
    ...toBookParams(this.filters()),
    search: this.query(),
    sortBy: this.sort().by,
    sortDir: this.sort().dir,
  }));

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
  protected readonly hasMore = computed(() => this.items().length < this.books.value().total);

  /** Cerca del final pide más; no tras un error, para no reintentar solo con cada scroll. */
  protected onScroll(list: HTMLElement) {
    const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < END_THRESHOLD;
    if (atEnd && this.more() === 'idle' && this.hasMore()) this.loadMore();
  }

  protected async loadMore() {
    if (this.more() === 'loading') return;
    const first = this.books.value();
    this.more.set('loading');
    try {
      await delay(MORE_DELAY);
      if (first !== this.books.value()) return;
      const page = await this.service.list({
        ...this.criteria(),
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

  protected openFilters() {
    this.dialog.open(FilterPanel, {
      closeLabel: 'Cerrar',
      context: { filters: this.filters } satisfies FilterPanelData,
    });
  }
}
