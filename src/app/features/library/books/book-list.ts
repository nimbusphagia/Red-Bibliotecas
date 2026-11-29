import { Dialog } from '@angular/cdk/dialog';
import { Component, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import type { Sort, SortOption } from '../../../shared/models';
import { debounced } from '../../../shared/utils/debounced';
import type { BookSort } from './book';
import { BookCard } from './book-card';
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
  imports: [BookCard, HlmButtonImports, HlmInputImports, QuickFilters, RouterLink],
  template: `
    <header>
      <h1>Libros</h1>
      <p>Cataloga y explora tu biblioteca</p>
      <a hlmBtn routerLink="tejuelos" variant="outline">Tejuelos</a>
      <a hlmBtn routerLink="nuevo">Nuevo</a>
    </header>

    <input
      #searchBox
      hlmInput
      type="search"
      aria-label="Buscar libros"
      placeholder="Buscar por título, autor o editorial..."
      [value]="search()"
      (input)="search.set(searchBox.value)"
    />

    <app-quick-filters [filters]="filters()" (opened)="openFilters($event)" />

    <label>
      Ordenar por
      <select #sortSelect (change)="sortBy(sortSelect.value)">
        @for (o of sorts; track o.key) {
          <option [value]="o.key" [selected]="o.key === sort().by">{{ o.label }}</option>
        }
      </select>
    </label>
    <button hlmBtn type="button" variant="ghost" (click)="flipSort()">
      {{ sort().dir === 'asc' ? 'Ascendente' : 'Descendente' }}
    </button>

    @if (books.isLoading()) {
      <p role="status">Cargando...</p>
    } @else if (books.error()) {
      <p role="alert">No se pudo cargar la lista</p>
    } @else {
      <ul>
        @for (book of books.value().items; track book.id) {
          <li><app-book-card [book]="book" /></li>
        } @empty {
          <li>Sin resultados</li>
        }
      </ul>
    }
  `,
})
export class BookList {
  private readonly service = inject(BookService);
  private readonly dialog = inject(Dialog);

  protected readonly sorts = SORTS;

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

  protected sortBy(key: string) {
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
