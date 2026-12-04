import { Component, computed, inject, resource, signal, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCircleX,
  lucideNotebookPen,
  lucidePlus,
  lucideSlidersHorizontal,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { ListPage } from '../../../layout/list-page';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
import { NewVisitorDialog } from './new-visitor-dialog';
import type { VisitorFilters } from './visitor';
import { VisitorFilterPanel, type VisitorFilterPanelData } from './visitor-filter-panel';
import { VisitorItem } from './visitor-item';
import { VisitorService } from './visitor.service';

/** Filtros del diálogo, con su nombre en los chips; el rol va aparte, en la lista. */
const PANEL_FILTERS: ['grade', string][] = [['grade', 'Grado']];

/** Lista de visitantes de la institución. */
@Component({
  selector: 'app-visitor-list',
  imports: [HlmBadgeImports, HlmButtonImports, NgIcon, ListPage, VisitorItem],
  host: { class: 'contents' },
  template: `
    <app-list-page
      title="Visitantes"
      description="Busca a quienes usan la biblioteca y registra a los nuevos."
      searchLabel="Buscar visitantes"
      searchPlaceholder="Buscar por nombre..."
      searchFirst
      [icon]="icons.visitors"
      [list]="visitors"
      [(search)]="search"
    >
      <button pageAction hlmBtn type="button" size="sm" class="ms-auto" (click)="add()">
        <ng-icon [svg]="icons.add" strokeWidth="2.75" />
        Nuevo
      </button>
      <li class="flex">
        <button
          hlmBtn
          type="button"
          variant="outline"
          size="icon-sm"
          class="relative size-7 shrink-0"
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
      </li>
      <!-- Sin rol, todos. -->
      @for (role of roleOptions(); track role?.id) {
        @let pressed = filters().role?.id === role?.id;
        <li class="flex max-w-full">
          <button
            hlmBadge
            type="button"
            variant="outline"
            class="h-7 px-2.5 hover:bg-accent hover:text-accent-foreground"
            [class]="
              pressed
                ? 'border-primary bg-accent text-accent-foreground'
                : 'border-foreground/35 text-foreground/80'
            "
            [attr.aria-pressed]="pressed"
            (click)="applyFilter({ role })"
          >
            {{ role?.label ?? 'Todos' }}
          </button>
        </li>
      }
      <!-- Los del diálogo que estén puestos; clic en uno lo quita. -->
      @for (chip of chips(); track chip.key) {
        <li>
          <button
            hlmBadge
            type="button"
            variant="outline"
            class="h-7 max-w-full px-2.5 hover:bg-accent hover:text-accent-foreground"
            [attr.aria-label]="'Quitar filtro ' + chip.name + ': ' + chip.label"
            (click)="removeFilter(chip.key)"
          >
            <ng-icon [svg]="icons.remove" class="text-muted-foreground" aria-hidden="true" />
            <span class="text-muted-foreground">{{ chip.name }}:</span>
            <span class="truncate">{{ chip.label }}</span>
          </button>
        </li>
      }
      <ng-template #card let-visitor>
        <app-visitor-item [visitor]="visitor" (filterBy)="applyFilter($event)" />
      </ng-template>
    </app-list-page>
  `,
})
export class VisitorList {
  private readonly service = inject(VisitorService);
  private readonly dialog = inject(HlmDialogService);

  protected readonly icons = {
    visitors: lucideUsers,
    add: lucidePlus,
    filters: lucideSlidersHorizontal,
    remove: lucideCircleX,
  };

  protected readonly search = signal('');
  private readonly query = debounced(this.search);
  protected readonly filters = signal<VisitorFilters>({});

  private readonly roles = resource({
    loader: () => this.service.roles(),
    defaultValue: [],
  });
  /** "Todos" (sin rol) y cada rol. */
  protected readonly roleOptions = computed(() => [undefined, ...this.roles.value()]);

  protected readonly activeFilters = computed(
    () => PANEL_FILTERS.filter(([key]) => this.filters()[key]).length,
  );
  protected readonly chips = computed(() => {
    const f = this.filters();
    return PANEL_FILTERS.flatMap(([key, name]) => {
      const value = f[key];
      return value ? [{ key, name, label: value.label }] : [];
    });
  });

  private readonly page = viewChild(ListPage);
  protected readonly visitors = pagedList({
    criteria: computed(() => ({ ...this.filters(), search: this.query() })),
    load: (params) => this.service.list(params),
    end: () => this.page()?.end(),
  });

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Préstamos', link: '/prestamos', icon: lucideNotebookPen },
      { label: 'Visitantes', icon: lucideUsers },
    ]);
  }

  protected applyFilter(patch: VisitorFilters) {
    this.filters.update((f) => ({ ...f, ...patch }));
  }

  protected removeFilter(key: keyof VisitorFilters) {
    this.applyFilter({ [key]: undefined });
  }

  protected openFilters() {
    this.dialog.open(VisitorFilterPanel, {
      closeLabel: 'Cerrar',
      context: { filters: this.filters } satisfies VisitorFilterPanelData,
    });
  }

  protected add() {
    this.dialog.open(NewVisitorDialog, { closeLabel: 'Cerrar' }).closed$.subscribe((added) => {
      if (added) this.visitors.reload();
    });
  }
}
