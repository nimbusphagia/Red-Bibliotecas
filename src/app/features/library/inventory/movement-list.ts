import { Component, computed, inject, resource, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBookX,
  lucideClipboardClock,
  lucideHandHeart,
  lucidePackageMinus,
  lucidePackagePlus,
  lucideSearchX,
  lucideShoppingCart,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { ListPage } from '../../../layout/list-page';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import { pagedList } from '../../../shared/utils/paged-list';
import { listSelection } from '../list-selection';
import { WorkingLibrary } from '../working-library';
import { MOVEMENT_TYPES, type MovementReason, type MovementType } from './movement';
import { MovementDetail } from './movement-detail';
import { MovementItem } from './movement-item';
import { MovementService } from './movement.service';

/** Sin tipo, entradas y salidas. */
const FILTERS: { label: string; type?: MovementType }[] = [
  { label: 'Todos' },
  { label: 'Entradas', type: 'ENTRY' },
  { label: 'Salidas', type: 'EXIT' },
];

/**
 * Lista de movimientos de inventario de la biblioteca de trabajo y, como en la de estantes, los
 * ejemplares del elegido al lado. Con `:id`, ese viene elegido. SpringLMS no busca en ellos, así
 * que no hay buscador.
 */
@Component({
  selector: 'app-movement-list',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmSeparatorImports,
    NgIcon,
    ListPage,
    MovementDetail,
    MovementItem,
    RouterLink,
    StatList,
    ToggleChip,
  ],
  host: { class: 'contents' },
  template: `
    <app-list-page
      title="Historial de Movimientos"
      description="Consulta las entradas y salidas de ejemplares de la biblioteca y quién las firmó."
      [icon]="icons.inventory"
      [list]="movements"
      [waiting]="library.libraries.isLoading()"
      [detailOpen]="!!selection.picked()"
    >
      <div pageAction class="ms-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
        <!-- Cifras de la biblioteca, sin filtros; si fallan, no se muestran. -->
        @if (!stats.error()) {
          <app-stat-list
            label="Resumen de movimientos"
            [stats]="statCards"
            [values]="stats.value()"
          />
          <hlm-separator orientation="vertical" />
        }
        <div class="flex gap-2">
          <a hlmBtn variant="outline" size="sm" routerLink="salida">
            <ng-icon [svg]="icons.exit" />
            Registrar salida
          </a>
          <!-- Temporal: oculta mientras se arma la página de entrada.
          <a hlmBtn size="sm" routerLink="entrada">
            <ng-icon [svg]="icons.entry" />
            {{ types.ENTRY.label }}
          </a>
          -->
        </div>
      </div>
      @for (filter of filters; track filter.label) {
        <li class="flex max-w-full">
          <button
            hlmBadge
            type="button"
            variant="outline"
            appToggleChip
            [pressed]="type() === filter.type"
            [attr.aria-pressed]="type() === filter.type"
            (click)="type.set(filter.type)"
          >
            {{ filter.label }}
          </button>
        </li>
      }
      <ng-template #card let-movement>
        <app-movement-item
          [movement]="movement"
          [selected]="movement.id === selection.selected()?.id"
          (picked)="selection.pickedId.set(movement.id)"
        />
      </ng-template>
      <ng-template #detail>
        @if (selection.selected(); as movement) {
          <app-movement-detail [movement]="movement" (closed)="selection.pickedId.set(undefined)" />
        }
      </ng-template>
    </app-list-page>
  `,
})
export class MovementList {
  private readonly service = inject(MovementService);
  protected readonly library = inject(WorkingLibrary);

  protected readonly icons = {
    inventory: lucideClipboardClock,
    entry: lucidePackagePlus,
    exit: lucidePackageMinus,
  };
  protected readonly types = MOVEMENT_TYPES;
  protected readonly filters = FILTERS;
  protected readonly type = signal<MovementType | undefined>(undefined);

  /** Cifras de la biblioteca de trabajo, en la cabecera. */
  protected readonly stats = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.service.stats(params),
  });
  protected readonly statCards: Stat<MovementReason>[] = [
    { key: 'PURCHASE', label: 'Compras', icon: lucideShoppingCart },
    { key: 'DONATION', label: 'Donaciones', icon: lucideHandHeart },
    { key: 'LOSS', label: 'Pérdidas', icon: lucideSearchX },
    { key: 'DAMAGE', label: 'Dañados', icon: lucideBookX },
  ];

  private readonly page = viewChild(ListPage);
  /** Sin biblioteca (aún cargando) no se pide nada. */
  protected readonly movements = pagedList({
    criteria: computed(() => {
      const library = this.library.current();
      return library && { library, type: this.type() };
    }),
    load: (params) => this.service.list(params),
    end: () => this.page()?.end(),
  });

  protected readonly selection = listSelection(
    this.movements.items,
    this.library.current,
    Number(inject(ActivatedRoute).snapshot.paramMap.get('id')) || undefined,
  );
}
