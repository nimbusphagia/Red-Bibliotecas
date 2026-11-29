import { Dialog } from '@angular/cdk/dialog';
import { Component, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDownAZ,
  lucideArrowUpZA,
  lucideCircleAlert,
  lucidePlus,
  lucideSearch,
  lucideSearchX,
  lucideTags,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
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
  type FilterDialog,
  type FilterPanelData,
} from './filters/filter-panel';
import { QuickFilters } from './filters/quick-filters';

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
    HlmButtonImports,
    HlmEmptyImports,
    HlmInputGroupImports,
    HlmItemImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    NgIcon,
    PageHeader,
    QuickFilters,
    RouterLink,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header title="Libros" description="Cataloga y explora tu biblioteca">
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
    </app-page-header>

    <div class="flex flex-col gap-3">
      <div class="flex flex-col gap-2 sm:flex-row">
        <div hlmInputGroup class="sm:flex-1">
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

        <div class="flex gap-2">
          <label class="sr-only" for="book-sort">Ordenar por</label>
          <hlm-native-select
            class="flex-1 sm:w-40"
            selectId="book-sort"
            [value]="sort().by"
            (valueChange)="sortBy($event)"
          >
            @for (o of sorts; track o.key) {
              <option hlmNativeSelectOption [value]="o.key">{{ o.label }}</option>
            }
          </hlm-native-select>
          <button
            hlmBtn
            type="button"
            size="icon"
            variant="outline"
            [attr.aria-label]="sort().dir === 'asc' ? 'Orden ascendente' : 'Orden descendente'"
            (click)="flipSort()"
          >
            <ng-icon [svg]="sort().dir === 'asc' ? icons.asc : icons.desc" />
          </button>
        </div>
      </div>

      <app-quick-filters [filters]="filters()" (opened)="openFilters($event)" />
    </div>

    @if (books.isLoading()) {
      <ul role="status" aria-label="Cargando" class="divide-y rounded-xl border">
        @for (i of placeholders; track i) {
          <li [class]="cols.row + ' px-3 py-3'">
            <div hlmSkeleton class="h-4 w-3/4"></div>
            <div hlmSkeleton [class]="cols.author + ' h-4 w-2/3'"></div>
            <div hlmSkeleton [class]="cols.publisher + ' h-4 w-2/3'"></div>
            <div hlmSkeleton [class]="cols.classification + ' h-4 w-2/3'"></div>
            <div hlmSkeleton class="ms-auto h-4 w-6"></div>
          </li>
        }
      </ul>
    } @else if (books.error()) {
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
    } @else if (books.value().items.length) {
      <div class="overflow-hidden rounded-xl border">
        <!-- Cada celda ya se entiende sola; la cabecera es solo visual. -->
        <div
          aria-hidden="true"
          [class]="
            cols.row + ' border-b bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground'
          "
        >
          <span>Título</span>
          <span [class]="cols.author">Autor</span>
          <span [class]="cols.publisher">Editorial</span>
          <span [class]="cols.classification">Clasificación</span>
          <span [class]="cols.copies">Ejemplares</span>
        </div>
        <ul hlmItemGroup class="gap-0 divide-y">
          @for (book of books.value().items; track book.id) {
            <li><app-book-item [book]="book" /></li>
          }
        </ul>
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
  private readonly dialog = inject(Dialog);

  protected readonly sorts = SORTS;
  protected readonly cols = BOOK_COLUMNS;
  protected readonly placeholders = [1, 2, 3, 4, 5, 6];
  protected readonly icons = {
    add: lucidePlus,
    labels: lucideTags,
    search: lucideSearch,
    asc: lucideArrowDownAZ,
    desc: lucideArrowUpZA,
    error: lucideCircleAlert,
    empty: lucideSearchX,
  };

  protected readonly search = signal('');
  private readonly query = debounced(this.search);
  protected readonly filters = signal<CatalogFilters>({});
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

  protected sortBy(key: string | null | undefined) {
    const option = SORTS.find((o) => o.key === key);
    if (option) this.sort.set({ by: option.key, dir: option.defaultDir });
  }

  protected flipSort() {
    this.sort.update((s) => ({ ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' }));
  }

  protected openFilters(open: FilterDialog) {
    this.dialog.open(FilterPanel, {
      ariaLabel: 'Filtros',
      data: { filters: this.filters, open } satisfies FilterPanelData,
    });
  }
}
