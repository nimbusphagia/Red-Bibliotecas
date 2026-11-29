import { Component, computed, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideCircleAlert,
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
import type { BookSort } from './book';
import { BOOK_COLUMNS, BookItem } from './book-item';
import { BookService } from './book.service';
import {
  FilterPanel,
  toBookParams,
  type CatalogFilters,
  type FilterPanelData,
} from './filters/filter-panel';

const PAGE_SIZE = 20;

const SORTS: SortOption<BookSort>[] = [
  { key: 'title', label: 'Título', defaultDir: 'asc' },
  { key: 'author', label: 'Autor', defaultDir: 'asc' },
  { key: 'publisher', label: 'Editorial', defaultDir: 'asc' },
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
    RouterLink,
  ],
  host: { class: 'flex min-h-0 flex-1 flex-col gap-6' },
  template: `
    <app-page-header title="Libros" description="Cataloga y explora tu biblioteca" />

    <!-- Más cerca de la cabecera que el resto (el host separa con gap-6). -->
    <div class="-mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
      <div class="flex gap-2">
        <a hlmBtn routerLink="tejuelos" variant="outline">
          <ng-icon [svg]="icons.labels" />
          Tejuelos
        </a>
        <a hlmBtn routerLink="nuevo">
          <ng-icon [svg]="icons.add" />
          Nuevo
        </a>
      </div>

      <div class="ms-auto flex w-full gap-2 @2xl/main:w-2/5">
        <div hlmInputGroup class="flex-1">
          <input
            #searchBox
            hlmInputGroupInput
            type="search"
            aria-label="Buscar libros"
            placeholder="Buscar por título, autor o editorial..."
            [value]="search()"
            (input)="search.set(searchBox.value)"
          />
          <div hlmInputGroupAddon>
            <ng-icon [svg]="icons.search" />
          </div>
        </div>

        <button hlmBtn type="button" variant="outline" (click)="openFilters()">
          <ng-icon [svg]="icons.filters" />
          Filtros
          @if (activeFilters() > 0) {
            <span hlmBadge class="h-4 min-w-4 px-1 tabular-nums">{{ activeFilters() }}</span>
          }
        </button>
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
        La cabecera va aparte, como una barra flotante sobre la lista. Si no cabe
        en el alto que queda, la lista se encoge y sus filas hacen scroll (solo
        vertical, sin barra visible) por debajo de la cabecera, que se queda fija.
      -->
      <div class="-mt-2 flex min-h-0 flex-col gap-3">
        <!-- La cabecera sigue visible al cargar para que no salte al reordenar. -->
        <div
          [class]="
            cols.row +
            ' shrink-0 rounded-xl border bg-muted/50 px-4 py-3 text-sm font-medium text-muted-foreground'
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
          <span aria-hidden="true" [class]="cols.classification">Clasificación</span>
          <span aria-hidden="true" [class]="cols.copies">Ejemplares</span>
        </div>
        @if (books.isLoading()) {
          <ul
            role="status"
            aria-label="Cargando"
            class="no-scrollbar min-h-0 divide-y overflow-x-hidden overflow-y-auto rounded-xl border"
          >
            @for (i of placeholders; track i) {
              <li [class]="cols.row + ' px-4 py-3'">
                <div hlmSkeleton class="h-4 w-3/4"></div>
                <div hlmSkeleton [class]="cols.author + ' h-4 w-2/3'"></div>
                <div hlmSkeleton [class]="cols.publisher + ' h-4 w-2/3'"></div>
                <div hlmSkeleton [class]="cols.classification + ' h-4 w-2/3'"></div>
                <div hlmSkeleton class="ms-auto h-4 w-6"></div>
              </li>
            }
          </ul>
        } @else {
          <ul
            hlmItemGroup
            class="no-scrollbar min-h-0 gap-0 divide-y overflow-x-hidden overflow-y-auto rounded-xl border"
          >
            @for (book of books.value().items; track book.id) {
              <li><app-book-item [book]="book" /></li>
            }
          </ul>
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
  protected readonly icons = {
    add: lucidePlus,
    labels: lucideTags,
    search: lucideSearch,
    asc: lucideArrowUp,
    desc: lucideArrowDown,
    error: lucideCircleAlert,
    empty: lucideSearchX,
    filters: lucideSlidersHorizontal,
  };

  protected readonly search = signal('');
  private readonly query = debounced(this.search);
  protected readonly filters = signal<CatalogFilters>({});
  protected readonly activeFilters = computed(
    () => Object.values(this.filters()).filter((v) => v !== undefined).length,
  );
  protected readonly sort = signal<Sort<BookSort>>({ by: 'title', dir: 'asc' });

  protected readonly books = resource({
    params: () => ({
      ...toBookParams(this.filters()),
      search: this.query(),
      sortBy: this.sort().by,
      sortDir: this.sort().dir,
    }),
    loader: ({ params }) => this.service.list({ ...params, limit: PAGE_SIZE, offset: 0 }),
    defaultValue: { items: [], total: 0 },
  });

  /** En la columna activa invierte el orden; en otra, la elige con su orden por defecto. */
  protected sortBy(option: SortOption<BookSort>) {
    this.sort.update((s) =>
      s.by === option.key
        ? { ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { by: option.key, dir: option.defaultDir },
    );
  }

  protected openFilters() {
    this.dialog.open(FilterPanel, {
      closeLabel: 'Cerrar',
      context: { filters: this.filters } satisfies FilterPanelData,
    });
  }
}
