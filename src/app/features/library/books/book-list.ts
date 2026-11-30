import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideBookCopy,
  lucideCircleAlert,
  lucideLibraryBig,
  lucideLoaderCircle,
  lucidePlus,
  lucideSearch,
  lucideSearchX,
  lucideSlidersHorizontal,
  lucideTag,
  lucideWrench,
  lucideCircleX,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import type { Option, Page, Sort, SortOption } from '../../../shared/models';
import { debounced } from '../../../shared/utils/debounced';
import type { BookListItem, BookSort, CatalogStats } from './book';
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
    HlmTooltipImports,
    NgIcon,
    PageHeader,
    QuickFilter,
    RouterLink,
  ],
  // Con libros, sin el padding inferior del layout: la lista llega al borde de
  // la pantalla. Sin libros (o con error) se queda, para que el aviso respire.
  host: {
    class: 'flex flex-1 flex-col gap-6',
    '[class.-mb-6]': 'showList()',
    '[class.md:-mb-10]': 'showList()',
  },
  template: `
    <!-- Con el padding del layout, 24px arriba: los mismos que bajo el buscador. -->
    <app-page-header
      #header
      class="pt-4 md:pt-3"
      title="Libros"
      [icon]="icons.books"
      description="Busca en el catálogo de la biblioteca y consulta los ejemplares de cada libro."
    >
      <!--
        Cifras de la biblioteca, sin filtros, a la izquierda del botón de registrar:
        icono y número (el nombre, en un tooltip); si fallan, no se muestran.
      -->
      @if (!stats.error()) {
        <dl class="ms-auto flex gap-x-5" aria-label="Resumen de la biblioteca">
          @for (s of statCards; track s.key) {
            <div class="flex items-center gap-2 text-muted-foreground" [hlmTooltip]="s.label">
              <span
                class="flex size-8 shrink-0 items-center justify-center rounded-full border"
                aria-hidden="true"
              >
                <ng-icon [svg]="s.icon" class="text-base" />
              </span>
              <!-- El nombre, para lectores de pantalla; a la vista, en el tooltip. -->
              <dt class="sr-only">{{ s.label }}</dt>
              <dd class="text-sm tabular-nums">
                @if (stats.value(); as value) {
                  {{ value[s.key].toLocaleString('es') }}
                } @else {
                  <div hlmSkeleton class="h-4 w-8"></div>
                }
              </dd>
            </div>
          }
        </dl>
        <div class="h-6 w-px bg-border" aria-hidden="true"></div>
      }
      <a
        hlmBtn
        size="icon"
        class="shrink-0"
        [class.ms-auto]="stats.error()"
        routerLink="nuevo"
        aria-label="Registrar libro"
        title="Registrar libro"
      >
        <ng-icon [svg]="icons.add" strokeWidth="2.75" />
      </a>
    </app-page-header>

    <!--
        Botón de filtros y filtros rápidos a la izquierda y el buscador a la derecha;
        en pantallas estrechas el buscador va en su propia fila, encima.
        La página hace scroll entera: la cabecera se va y esta barra se queda
        pegada arriba, con fondo de borde a borde (los márgenes negativos
        compensan el padding del layout y el suyo propio). El sticky se pega
        dentro del padding superior del layout (pt-2 / md:pt-3): el top negativo
        lo anula para que no quede una franja por la que se vean las tarjetas.
        Ya pegada, lleva menos padding; el margen inferior compensa lo que quita
        (el superior no cambia) para que su hueco en la página no varíe y nada salte.
      -->
    <div
      #bar
      class="sticky -top-2 z-10 -mx-6 -mt-6 flex flex-wrap items-start gap-x-3 gap-y-3 bg-background px-6 transition-[padding,margin] md:-top-3 md:-mx-10 md:px-10"
      [class]="stuck() ? '-mb-1 border-b pt-3 pb-4' : '-mb-6 border-b border-transparent py-6'"
    >
      <div class="flex min-w-0 flex-1 items-start gap-3">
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

        <!--
            Filtros rápidos, cada uno en su sitio esté puesto o no, y tras ellos el
            resto de los aplicados (clic en uno lo quita).
          -->
        <ul class="flex min-w-0 flex-1 flex-wrap gap-2 py-1" aria-label="Filtros">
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

      <div hlmInputGroup class="order-first w-full shrink-0 @2xl/main:order-none @2xl/main:w-120">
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
      <!--
        La lista ocupa todo el alto que queda, aunque tenga pocas filas, sobre
        un fondo algo más claro y de borde a borde que la separa de la cabecera
        y el buscador, pegada al borde inferior de la barra sticky.
      -->
      <div class="-mx-6 flex flex-1 gap-6 border-t bg-surface px-6 pt-6 md:-mx-10 md:px-10">
        <!--
          Cabecera y tarjetas en una misma columna; el scroll lo lleva la página.
          Las listas son \`relative\` para que los \`sr-only\` (absolutos) de las filas
          queden dentro de ellas y no alarguen el scroll.
        -->
        <div class="flex min-w-0 flex-1 flex-col">
          <div class="flex flex-1 flex-col gap-4">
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
            @if (skeleton()) {
              <ul
                role="status"
                aria-label="Cargando"
                class="relative grid grid-cols-1 content-start gap-8 pb-6 md:pt-4 md:pb-10 @2xl/main:grid-cols-2"
              >
                @for (i of placeholders; track i) {
                  <!-- Las tres líneas de la tarjeta, con sus mismas medidas. -->
                  <li [class]="cardCell + ' flex-col gap-4 rounded-xs border bg-card p-5'">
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
              <!--
                Las filas de la rejilla miden lo que la tarjeta más alta. Arriba (con el
                hueco bajo el buscador) y abajo, lo mismo que a los lados: 24px / md:40px.
              -->
              <!--
                Con otra búsqueda en camino se siguen viendo los resultados anteriores,
                atenuados (con un retraso, para que una respuesta rápida no parpadee).
              -->
              <div
                class="relative flex flex-col gap-y-8 pb-6 transition-opacity md:pt-4 md:pb-10"
                [class]="books.isLoading() ? 'opacity-50 delay-200' : 'delay-0'"
                [attr.aria-busy]="books.isLoading()"
              >
                <ul hlmItemGroup class="grid auto-rows-fr grid-cols-1 gap-8 @2xl/main:grid-cols-2">
                  @for (book of items(); track book.id) {
                    <li [class]="cardCell">
                      <app-book-item [book]="book" (filterBy)="toggleFilter($event)" />
                    </li>
                  }
                  <!--
                    Con dos columnas, un hueco completa la última fila si queda impar;
                    al final de la lista, avisa de que no hay más libros que cargar.
                  -->
                  @if (items().length % 2) {
                    <li
                      class="hidden flex-col items-center justify-center gap-1 rounded-xs border border-dashed border-foreground/15 p-5 text-center text-sm text-muted-foreground @2xl/main:flex"
                    >
                      @if (!hasMore()) {
                        <span class="font-medium text-foreground">Has llegado al final</span>
                        <span>
                          {{
                            items().length === 1
                              ? 'Este es el único libro'
                              : 'Estos son los ' + items().length.toLocaleString('es') + ' libros'
                          }}
                          de la búsqueda
                        </span>
                      }
                    </li>
                  }
                </ul>
                <!--
                  La siguiente página se pide cuando esta fila entra en pantalla; el
                  botón queda para cuando ya estaba a la vista y no hubo scroll.
                -->
                @if (hasMore()) {
                  <div
                    #end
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

    // El scroll lo lleva el contenedor del layout, padre de la página.
    // En el constructor el host aún no está en el DOM: se busca al renderizar.
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let scroller: HTMLElement | null = null;
    // Pegada = más abajo de donde la deja el flujo: justo tras la cabecera
    // (el gap de la página menos su margen superior).
    const onScroll = () => {
      const bar = this.bar().nativeElement;
      const offset =
        parseFloat(getComputedStyle(host).rowGap) + parseFloat(getComputedStyle(bar).marginTop);
      const natural = this.header().nativeElement.getBoundingClientRect().bottom + offset;
      this.stuck.set(bar.getBoundingClientRect().top > natural + 1);
    };
    afterNextRender(() => {
      scroller = host.parentElement;
      scroller?.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    });
    inject(DestroyRef).onDestroy(() => scroller?.removeEventListener('scroll', onScroll));
  }

  /** Barra del buscador y si está pegada arriba (con la página ya desplazada). */
  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly header = viewChild.required('header', { read: ElementRef<HTMLElement> });
  protected readonly stuck = signal(false);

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
    books: lucideLibraryBig,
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
  /** Cifras de la biblioteca de trabajo, en la cabecera. */
  protected readonly stats = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.service.stats(params),
  });
  protected readonly statCards: { key: keyof CatalogStats; label: string; icon: string }[] = [
    { key: 'books', label: 'Libros', icon: lucideLibraryBig },
    { key: 'copies', label: 'Ejemplares', icon: lucideBookCopy },
    { key: 'outdatedLabels', label: 'Tejuelos desactualizados', icon: lucideTag },
    { key: 'damaged', label: 'Dañados', icon: lucideWrench },
  ];

  protected readonly books = resource({
    params: this.criteria,
    loader: ({ params }) => this.service.list({ ...params, limit: PAGE_SIZE, offset: 0 }),
    defaultValue: { items: [], total: 0 },
  });
  /**
   * La última primera página que llegó. Mientras se carga otra se queda la
   * anterior, en vez de vaciar la lista y mostrar el esqueleto en cada búsqueda.
   */
  private readonly page = linkedSignal<
    Page<BookListItem> | undefined,
    Page<BookListItem> | undefined
  >({
    source: () => {
      const status = this.books.status();
      return status === 'resolved' || status === 'local' ? this.books.value() : undefined;
    },
    computation: (value, previous) => value ?? previous?.value,
  });
  private readonly extra = linkedSignal<unknown, BookListItem[]>({
    source: this.page,
    computation: () => [],
  });
  protected readonly more = linkedSignal<unknown, 'idle' | 'loading' | 'error'>({
    source: this.page,
    computation: () => 'idle',
  });
  protected readonly items = computed(() => [...(this.page()?.items ?? []), ...this.extra()]);
  /** Esqueleto solo en la primera carga, sin resultados anteriores que mostrar. */
  protected readonly skeleton = computed(
    () => !this.page() && (this.books.isLoading() || this.library.libraries.isLoading()),
  );
  /** Lista (o su esqueleto) en vez del aviso de error o de vacío. */
  protected readonly showList = computed(
    () => !this.books.error() && (this.skeleton() || this.items().length > 0),
  );
  protected readonly hasMore = computed(() => this.items().length < (this.page()?.total ?? 0));

  /** Fila del final de la lista (con su loader o botón), mientras haya más páginas. */
  private readonly end = viewChild<ElementRef<HTMLElement>>('end');

  /**
   * Al entrar en pantalla la fila del final, pide más; no tras un error, para
   * no reintentar solo con cada scroll.
   */
  private readonly loadOnEnd = effect((onCleanup) => {
    const end = this.end()?.nativeElement;
    if (!end) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && this.more() === 'idle' && this.hasMore()) this.loadMore();
    });
    observer.observe(end);
    onCleanup(() => observer.disconnect());
  });

  protected async loadMore() {
    // Con otra búsqueda en camino, la página siguiente sería de la anterior.
    if (this.more() === 'loading' || this.books.isLoading()) return;
    const first = this.page();
    const criteria = this.criteria();
    if (!criteria) return;
    this.more.set('loading');
    try {
      await delay(MORE_DELAY);
      if (first !== this.page()) return;
      const page = await this.service.list({
        ...criteria,
        limit: PAGE_SIZE,
        offset: this.items().length,
      });
      // Si mientras tanto cambió la búsqueda (o se recargó), esta página ya no sirve.
      if (first !== this.page()) return;
      // Sin repetidos por si el catálogo cambió entre páginas.
      const seen = new Set(this.items().map((b) => b.id));
      this.extra.update((list) => [...list, ...page.items.filter((b) => !seen.has(b.id))]);
      this.more.set('idle');
    } catch {
      if (first === this.page()) this.more.set('error');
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
