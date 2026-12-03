import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCircleAlert,
  lucideLoaderCircle,
  lucidePlus,
  lucideSearch,
  lucideSearchX,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { PageHeader } from '../../../layout/page-header';
import { QuickFilter } from '../../../shared/forms/quick-filter';
import type { Option } from '../../../shared/models';
import { debounced } from '../../../shared/utils/debounced';
import { matching } from '../../../shared/utils/matching';
import { pagedList } from '../../../shared/utils/paged-list';
import { stuckBar } from '../../../shared/utils/stuck-bar';
import { NewVisitorDialog } from './new-visitor-dialog';
import { STATUSES, type VisitorFilters } from './visitor';
import { VisitorItem } from './visitor-item';
import { VisitorService } from './visitor.service';

/** Lista de visitantes, con la misma estructura que la de libros (`BookList`). */
@Component({
  selector: 'app-visitor-list',
  imports: [
    HlmButtonImports,
    HlmEmptyImports,
    HlmInputGroupImports,
    HlmItemImports,
    HlmSkeletonImports,
    NgIcon,
    PageHeader,
    QuickFilter,
    VisitorItem,
  ],
  // Con visitantes, la lista llega al borde inferior de la pantalla.
  host: {
    class: 'flex flex-1 flex-col gap-5',
    '[class.-mb-6]': 'showList()',
    '[class.md:-mb-10]': 'showList()',
  },
  template: `
    <app-page-header
      #header
      class="pt-2 md:pt-3 [&_p]:mt-1.5"
      title="Visitantes"
      [icon]="icons.visitors"
      description="Busca a quienes usan la biblioteca y registra a los nuevos."
    >
      <button hlmBtn type="button" size="sm" class="ms-auto" (click)="add()">
        <ng-icon [svg]="icons.add" strokeWidth="2.75" />
        Nuevo
      </button>
    </app-page-header>

    <!-- Barra pegajosa: los márgenes y el padding son los de la lista de libros. -->
    <div
      #bar
      class="sticky -top-2 z-10 -mx-6 -mt-5 flex flex-wrap items-start gap-x-3 gap-y-3 bg-background px-6 transition-[padding,margin,box-shadow] md:-top-3 md:-mx-10 md:px-10"
      [class]="stuck() ? '-mb-1 border-b py-4 shadow-lg' : '-mb-5 border-b border-transparent py-6'"
    >
      <ul class="flex min-w-0 flex-1 flex-wrap gap-2 py-0.5" aria-label="Filtros">
        @for (q of quickFilters; track q.key) {
          <li class="flex max-w-full">
            <app-quick-filter
              [name]="q.name"
              [value]="filters()[q.key]"
              [fetchOptions]="q.fetch"
              (picked)="setFilter(q.key, $event)"
              (cleared)="setFilter(q.key, undefined)"
            />
          </li>
        }
      </ul>

      <div
        hlmInputGroup
        class="order-first h-8 w-full shrink-0 @2xl/main:order-none @2xl/main:w-120"
      >
        <input
          #searchBox
          hlmInputGroupInput
          class="h-8"
          type="search"
          aria-label="Buscar visitantes"
          placeholder="Buscar por nombre..."
          [value]="search()"
          (input)="search.set(searchBox.value)"
        />
        <div hlmInputGroupAddon>
          <ng-icon [svg]="icons.search" />
        </div>
      </div>
    </div>

    @if (visitors.error()) {
      <div hlmEmpty role="alert" class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.error" /></div>
          <div hlmEmptyTitle>No se pudo cargar la lista</div>
          <div hlmEmptyDescription>Revisa tu conexión e inténtalo de nuevo.</div>
        </div>
        <div hlmEmptyContent>
          <button hlmBtn type="button" variant="outline" (click)="visitors.reload()">
            Reintentar
          </button>
        </div>
      </div>
    } @else if (showList()) {
      <div class="-mx-6 flex-1 border-t bg-surface px-6 pt-7 md:-mx-10 md:px-10">
        @if (!visitors.loaded()) {
          <ul
            role="status"
            aria-label="Cargando"
            class="grid grid-cols-1 gap-5 pb-5 @2xl/main:grid-cols-2 @5xl/main:grid-cols-3"
          >
            @for (i of placeholders; track i) {
              <li class="flex flex-col gap-3 rounded-sm border bg-card p-4">
                <div class="flex h-5 items-center">
                  <div hlmSkeleton class="h-4 w-2/5"></div>
                </div>
                <div class="flex h-4 items-center gap-4">
                  <div hlmSkeleton class="h-3 w-24"></div>
                  <div hlmSkeleton class="h-3 w-28"></div>
                </div>
              </li>
            }
          </ul>
        } @else {
          <!-- Con otra búsqueda en camino se ven los resultados anteriores, atenuados. -->
          <div
            class="relative flex flex-col gap-y-5 pb-5 transition-opacity"
            [class]="visitors.isLoading() ? 'opacity-50 delay-200' : 'delay-0'"
            [attr.aria-busy]="visitors.isLoading()"
          >
            <ul
              hlmItemGroup
              class="grid auto-rows-fr grid-cols-1 gap-5 @2xl/main:grid-cols-2 @5xl/main:grid-cols-3"
            >
              @for (visitor of visitors.items(); track visitor.id) {
                <li class="flex min-w-0">
                  <app-visitor-item [visitor]="visitor" (filterBy)="applyFilter($event)" />
                </li>
              }
            </ul>
            @if (visitors.hasMore()) {
              <div
                #end
                role="status"
                class="flex items-center justify-center gap-3 px-4 py-3 text-sm text-muted-foreground"
              >
                @if (visitors.more() === 'loading') {
                  <ng-icon [svg]="icons.loading" class="animate-spin" aria-hidden="true" />
                  Cargando más...
                } @else {
                  @if (visitors.more() === 'error') {
                    No se pudieron cargar más visitantes
                  }
                  <button
                    hlmBtn
                    type="button"
                    variant="outline"
                    size="sm"
                    (click)="visitors.loadMore()"
                  >
                    {{ visitors.more() === 'error' ? 'Reintentar' : 'Cargar más' }}
                  </button>
                }
              </div>
            }
          </div>
        }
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
export class VisitorList {
  private readonly service = inject(VisitorService);
  private readonly dialog = inject(HlmDialogService);

  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly header = viewChild.required('header', { read: ElementRef<HTMLElement> });
  protected readonly stuck = stuckBar(this.header, this.bar);

  protected readonly placeholders = [1, 2, 3, 4, 5, 6];
  protected readonly icons = {
    visitors: lucideUsers,
    add: lucidePlus,
    search: lucideSearch,
    error: lucideCircleAlert,
    loading: lucideLoaderCircle,
    empty: lucideSearchX,
  };

  protected readonly search = signal('');
  private readonly query = debounced(this.search);
  /** De entrada, solo los activos. */
  protected readonly filters = signal<VisitorFilters>({ status: STATUSES.active });
  protected readonly quickFilters: {
    key: keyof VisitorFilters;
    name: string;
    fetch: (search: string) => Promise<Option[]>;
  }[] = [
    { key: 'role', name: 'Rol', fetch: async (s) => matching(await this.service.roles(), s) },
    { key: 'grade', name: 'Grado', fetch: async (s) => matching(await this.service.grades(), s) },
    { key: 'status', name: 'Estado', fetch: async (s) => matching(Object.values(STATUSES), s) },
  ];

  private readonly end = viewChild<ElementRef<HTMLElement>>('end');
  protected readonly visitors = pagedList({
    criteria: computed(() => ({ ...this.filters(), search: this.query() })),
    load: (params) => this.service.list(params),
    end: this.end,
  });
  /** Lista (o su esqueleto) en vez del aviso de error o de vacío. */
  protected readonly showList = computed(
    () => !this.visitors.error() && (!this.visitors.loaded() || this.visitors.items().length > 0),
  );

  protected setFilter(key: keyof VisitorFilters, value: Option | undefined) {
    this.applyFilter({ [key]: value });
  }

  protected applyFilter(patch: VisitorFilters) {
    this.filters.update((f) => ({ ...f, ...patch }));
  }

  protected add() {
    this.dialog.open(NewVisitorDialog, { closeLabel: 'Cerrar' }).closed$.subscribe((added) => {
      if (added) this.visitors.reload();
    });
  }
}
