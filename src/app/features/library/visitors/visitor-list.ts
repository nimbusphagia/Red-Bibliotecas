import { Component, computed, inject, resource, signal, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCircleX,
  lucideClockAlert,
  lucideNotebookPen,
  lucidePlus,
  lucideShieldAlert,
  lucideShieldCheck,
  lucideSlidersHorizontal,
  lucideTriangleAlert,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { ListPage } from '../../../layout/list-page';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
import { NewVisitorDialog } from './new-visitor-dialog';
import { REPUTATIONS, type Reputation, type VisitorFilters, type VisitorStats } from './visitor';
import { VisitorFilterPanel, type VisitorFilterPanelData } from './visitor-filter-panel';
import { VisitorItem } from './visitor-item';
import { VisitorService } from './visitor.service';

/** Las reputaciones de a una, en la lista; sin reputación, todos. */
const REPUTATION_OPTIONS: { label: string; reputation?: Reputation }[] = [
  { label: 'Todos' },
  { label: 'Confiables', reputation: 'RELIABLE' },
  { label: 'En riesgo', reputation: 'AT_RISK' },
];

/** Si la reputación puesta es la de un botón de la lista (o ninguna). */
const isInline = (reputation?: Reputation[]) =>
  !reputation ||
  (reputation.length === 1 && REPUTATION_OPTIONS.some((o) => o.reputation === reputation[0]));

/**
 * Filtros del diálogo, con su nombre y su valor en los chips (sin valor, no está puesto).
 * La reputación lleva chip solo si no es la de un botón de la lista.
 */
const PANEL_FILTERS: {
  key: 'role' | 'grade' | 'reputation';
  name: string;
  label: (f: VisitorFilters) => string | undefined;
}[] = [
  { key: 'role', name: 'Rol', label: (f) => f.role?.label },
  { key: 'grade', name: 'Grado', label: (f) => f.grade?.label },
  {
    key: 'reputation',
    name: 'Reputación',
    label: (f) =>
      isInline(f.reputation)
        ? undefined
        : f.reputation?.map((r) => REPUTATIONS[r].label).join(', '),
  },
];

/** Lista de visitantes de la institución. */
@Component({
  selector: 'app-visitor-list',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmSeparatorImports,
    NgIcon,
    ListPage,
    StatList,
    VisitorItem,
  ],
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
      <div pageAction class="ms-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
        <!-- Cifras de los activos, sin filtros; si fallan, no se muestran. -->
        @if (!stats.error()) {
          <app-stat-list
            label="Resumen de visitantes"
            [stats]="statCards"
            [values]="stats.value()"
          />
          <hlm-separator orientation="vertical" />
        }
        <button hlmBtn type="button" size="sm" (click)="add()">
          <ng-icon [svg]="icons.add" strokeWidth="2.75" />
          Nuevo
        </button>
      </div>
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
      <!-- De a una; varias, desde el diálogo. -->
      @for (option of reputationOptions; track option.label) {
        @let pressed = isPressed(option.reputation);
        <li class="flex max-w-full">
          <button
            hlmBadge
            type="button"
            variant="outline"
            [class]="
              'h-7 px-2.5 hover:bg-accent hover:text-accent-foreground ' +
              (pressed
                ? 'border-primary bg-accent text-accent-foreground'
                : 'border-foreground/35 text-foreground/80')
            "
            [attr.aria-pressed]="pressed"
            (click)="applyFilter({ reputation: option.reputation && [option.reputation] })"
          >
            {{ option.label }}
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

  protected readonly reputationOptions = REPUTATION_OPTIONS;

  /** Cifras de los activos, en la cabecera. */
  protected readonly stats = resource({ loader: () => this.service.stats() });
  protected readonly statCards: Stat<keyof VisitorStats>[] = [
    { key: 'total', label: 'Visitantes', icon: lucideUsers },
    { key: 'reliable', label: 'Confiables', icon: lucideShieldCheck },
    { key: 'atRisk', label: 'En riesgo', icon: lucideShieldAlert },
    { key: 'withOverdueLoans', label: 'Con préstamos vencidos', icon: lucideClockAlert },
    { key: 'withIncidents', label: 'Con incidentes', icon: lucideTriangleAlert },
  ];

  protected readonly chips = computed(() => {
    const f = this.filters();
    return PANEL_FILTERS.flatMap(({ key, name, label }) => {
      const value = label(f);
      return value ? [{ key, name, label: value }] : [];
    });
  });
  protected readonly activeFilters = computed(() => this.chips().length);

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

  /** Sin reputación, "Todos"; con varias elegidas en el diálogo, ninguno. */
  protected isPressed(reputation?: Reputation) {
    const current = this.filters().reputation;
    return isInline(current) && current?.[0] === reputation;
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

  /** Uno nuevo también cambia las cifras. */
  protected add() {
    this.dialog.open(NewVisitorDialog, { closeLabel: 'Cerrar' }).closed$.subscribe((added) => {
      if (added) {
        this.visitors.reload();
        this.stats.reload();
      }
    });
  }
}
