import { Component, computed, inject, resource, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBookCopy,
  lucideBuilding2,
  lucideFolder,
  lucideFolderTree,
  lucideHammer,
  lucideLayers,
  lucideLibrary,
  lucidePenLine,
  lucidePlus,
  lucideRefreshCw,
  lucideTags,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { ListPage } from '../../../layout/list-page';
import { QuickFilter } from '../../../shared/forms/quick-filter';
import type { Option } from '../../../shared/models';
import { FilterButton, FilterChip } from '../../../shared/ui/filter-button';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import { debounced } from '../../../shared/utils/debounced';
import { matching } from '../../../shared/utils/matching';
import { pagedList } from '../../../shared/utils/paged-list';
import { WorkingLibrary } from '../working-library';
import type { CatalogStats } from './book';
import { BookItem } from './book-item';
import { BookService } from './book.service';
import {
  FilterPanel,
  toBookParams,
  type CatalogFilters,
  type FilterPanelData,
} from './filters/filter-panel';

type QuickKey = 'author' | 'publisher' | 'category' | 'subcategory';

/** Nombre de cada filtro en la barra de filtros aplicados. */
const FILTER_NAMES: [keyof CatalogFilters, string][] = [
  ['author', 'Autor'],
  ['series', 'Serie'],
  ['publisher', 'Editorial'],
  ['collection', 'Colección'],
  ['category', 'Categoría'],
  ['subcategory', 'Subcategoría'],
];

/** El icono de cada filtro puesto, el de su dato en la ficha del libro. */
const FILTER_ICONS: Record<keyof CatalogFilters, string> = {
  author: lucidePenLine,
  publisher: lucideBuilding2,
  collection: lucideLibrary,
  series: lucideLayers,
  category: lucideFolder,
  subcategory: lucideFolderTree,
};

/** Catálogo de la biblioteca de trabajo, por título. */
@Component({
  selector: 'app-book-list',
  imports: [
    BookItem,
    FilterButton,
    FilterChip,
    HlmBadgeImports,
    HlmButtonImports,
    HlmSeparatorImports,
    HlmSkeletonImports,
    ListPage,
    NgIcon,
    QuickFilter,
    RouterLink,
    StatList,
    ToggleChip,
  ],
  host: { class: 'contents' },
  template: `
    <app-list-page
      title="Libros"
      description="Busca en el catálogo de la biblioteca y consulta los ejemplares de cada libro."
      searchLabel="Buscar libros"
      searchPlaceholder="Buscar por título, autor, editorial, serie..."
      wideSearch
      wideCards
      [icon]="icons.books"
      [list]="books"
      [waiting]="library.libraries.isLoading()"
      [(search)]="search"
    >
      <div pageAction class="ms-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
        <!-- Cifras de la biblioteca, sin filtros; si fallan, no se muestran. -->
        @if (!stats.error()) {
          <app-stat-list
            label="Resumen de la biblioteca"
            [stats]="statCards"
            [values]="stats.value()"
          />
          <hlm-separator orientation="vertical" />
        }
        <div class="flex gap-2">
          <a hlmBtn variant="outline" size="sm" routerLink="estantes">
            <ng-icon [svg]="icons.shelves" />
            Estantería
          </a>
          <a hlmBtn variant="outline" size="sm" routerLink="tejuelos">
            <ng-icon [svg]="icons.labels" />
            Tejuelos
          </a>
          <a hlmBtn size="sm" routerLink="nuevo">
            <ng-icon [svg]="icons.add" strokeWidth="2.75" />
            Nuevo
          </a>
        </div>
      </div>
      <li class="flex">
        <app-filter-button [count]="activeFilters()" (opened)="openFilters()" />
      </li>
      <!-- Sin marcar, todo el catálogo, también lo que la biblioteca no tiene. -->
      <li class="flex">
        <button
          hlmBadge
          type="button"
          variant="outline"
          appToggleChip
          [pressed]="stocked()"
          [attr.aria-pressed]="stocked()"
          (click)="stocked.set(!stocked())"
        >
          <ng-icon [svg]="icons.copies" aria-hidden="true" />
          Con ejemplares
        </button>
      </li>
      <!--
        Filtros rápidos, cada uno en su sitio esté puesto o no, y tras ellos el
        resto de los aplicados (clic en uno lo quita).
      -->
      @for (q of quickFilters; track q.key) {
        <li class="flex max-w-full">
          <app-quick-filter
            [name]="q.name"
            [value]="filters()[q.key]"
            [icon]="FILTER_ICONS[q.key]"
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
          <li class="flex max-w-full">
            <app-filter-chip
              [name]="chip.name"
              [label]="chip.label"
              [icon]="FILTER_ICONS[chip.key]"
              (removed)="removeFilter(chip.key)"
            />
          </li>
        }
      }
      <ng-template #card let-book>
        <app-book-item [book]="book" (filterBy)="toggleFilter($event)" />
      </ng-template>
      <!-- Las tres líneas de la tarjeta, con sus mismas medidas. -->
      <ng-template #placeholder>
        <div class="flex h-5 items-center">
          <div hlmSkeleton class="h-4 w-2/5"></div>
        </div>
        <div class="flex h-4 items-center gap-4">
          <div hlmSkeleton class="h-3 w-32"></div>
          <div hlmSkeleton class="h-3 w-24"></div>
          <div hlmSkeleton class="h-3 w-20"></div>
        </div>
        <div class="flex gap-1.5 border-t pt-3">
          <div hlmSkeleton class="h-6 w-28 rounded-full"></div>
          <div hlmSkeleton class="h-6 w-20 rounded-full"></div>
          <div hlmSkeleton class="h-6 w-16 rounded-full"></div>
        </div>
      </ng-template>
    </app-list-page>
  `,
})
export class BookList {
  private readonly service = inject(BookService);
  protected readonly library = inject(WorkingLibrary);
  private readonly dialog = inject(HlmDialogService);

  protected readonly FILTER_ICONS = FILTER_ICONS;

  protected readonly icons = {
    books: lucideLibrary,
    add: lucidePlus,
    shelves: lucideShelvingUnit,
    labels: lucideTags,
    copies: lucideBookCopy,
  };

  protected readonly search = signal('');
  /** Solo los libros con ejemplares en la biblioteca, de entrada. */
  protected readonly stocked = signal(true);
  private readonly query = debounced(this.search);
  /** Al llegar, los que pida el enlace en el estado de la navegación (p. ej. desde la ficha de un libro). */
  protected readonly filters = signal<CatalogFilters>(
    inject(Router).currentNavigation()?.extras.state?.['filters'] ?? {},
  );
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

  /** Cifras de la biblioteca de trabajo, en la cabecera. */
  protected readonly stats = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.service.stats(params),
  });
  protected readonly statCards: Stat<keyof CatalogStats>[] = [
    { key: 'books', label: 'Libros', icon: lucideLibrary },
    { key: 'copies', label: 'Ejemplares', icon: lucideBookCopy },
    { key: 'outdatedLabels', label: 'Tejuelos desactualizados', icon: lucideRefreshCw },
    { key: 'damaged', label: 'Dañados', icon: lucideHammer },
  ];

  private readonly page = viewChild(ListPage);
  /** Sin biblioteca (aún cargando) no se pide nada. */
  protected readonly books = pagedList({
    criteria: computed(() => {
      const library = this.library.current();
      return (
        library && {
          ...toBookParams(this.filters()),
          libraryId: library.id,
          stocked: this.stocked(),
          search: this.query(),
          sortBy: 'title' as const,
          sortDir: 'asc' as const,
        }
      );
    }),
    load: (params) => this.service.list(params),
    end: () => this.page()?.end(),
  });

  /**
   * Filtro pedido desde una fila (autor, editorial, serie o colección). Si ya se filtra
   * por ese mismo, lo quita.
   */
  protected toggleFilter(patch: Partial<CatalogFilters>) {
    this.filters.update((f) => {
      const next = { ...f, ...patch };
      for (const key of ['author', 'publisher', 'series', 'collection'] as const) {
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
