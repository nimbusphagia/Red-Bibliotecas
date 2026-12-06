import { Component, computed, effect, inject, resource, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCircleDashed,
  lucideCircleCheck,
  lucideClockAlert,
  lucideNotebookPen,
  lucidePlus,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import { ListPage } from '../../../layout/list-page';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
import { listSelection } from '../list-selection';
import { WorkingLibrary } from '../working-library';
import { LOAN_STATUSES, type Loan, type LoanStats, type LoanStatus } from './loan';
import { LoanDetail } from './loan-detail';
import { LoanItem } from './loan-item';
import { LoanService } from './loan.service';

/** Sin estados, todos. Los vencidos también siguen en curso. */
const FILTERS: { label: string; status: LoanStatus[] }[] = [
  { label: 'Todos', status: [] },
  { label: LOAN_STATUSES.OPEN.label, status: ['OPEN', 'OVERDUE'] },
  { label: LOAN_STATUSES.OVERDUE.label, status: ['OVERDUE'] },
  { label: LOAN_STATUSES.CLOSED.label, status: ['CLOSED'] },
];

/** Lista de préstamos de la biblioteca de trabajo. */
@Component({
  selector: 'app-loan-list',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmSeparatorImports,
    ListPage,
    LoanDetail,
    LoanItem,
    NgIcon,
    RouterLink,
    StatList,
    ToggleChip,
  ],
  host: { class: 'contents' },
  template: `
    <app-list-page
      title="Préstamos"
      description="Consulta los préstamos de la biblioteca y cuáles faltan devolver."
      searchLabel="Buscar préstamos"
      searchPlaceholder="Buscar por visitante..."
      searchFirst
      [icon]="icon"
      [list]="loans"
      [waiting]="library.libraries.isLoading()"
      [detailOpen]="!!selection.picked()"
      [(search)]="search"
    >
      <div pageAction class="ms-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
        <!-- Cifras de la biblioteca, sin filtros; si fallan, no se muestran. -->
        @if (!stats.error()) {
          <app-stat-list
            label="Resumen de préstamos"
            [stats]="statCards"
            [values]="stats.value()"
          />
          <hlm-separator orientation="vertical" />
        }
        <div class="flex gap-2">
          <a hlmBtn variant="outline" size="sm" routerLink="visitantes">
            <ng-icon [svg]="icons.visitors" />
            Visitantes
          </a>
          <a hlmBtn size="sm" routerLink="nuevo">
            <ng-icon [svg]="icons.add" strokeWidth="2.75" />
            Nuevo
          </a>
        </div>
      </div>
      @for (filter of filters; track filter.label) {
        <li class="flex max-w-full">
          <button
            hlmBadge
            type="button"
            variant="outline"
            appToggleChip
            [pressed]="status() === filter.status"
            [attr.aria-pressed]="status() === filter.status"
            (click)="status.set(filter.status)"
          >
            {{ filter.label }}
          </button>
        </li>
      }
      <ng-template #card let-loan>
        <app-loan-item
          [loan]="loan"
          [selected]="loan.id === selection.selected()?.id"
          (picked)="selection.pickedId.set(loan.id)"
        />
      </ng-template>
      <ng-template #detail>
        @if (selection.selected(); as loan) {
          <app-loan-detail
            [loan]="loan"
            [highlight]="loan.id === arrival.loan ? arrival.line : undefined"
            (changed)="onChanged($event)"
            (closed)="selection.pickedId.set(undefined)"
          />
        }
      </ng-template>
    </app-list-page>
  `,
})
export class LoanList {
  private readonly service = inject(LoanService);
  protected readonly library = inject(WorkingLibrary);
  protected readonly icon = lucideNotebookPen;
  protected readonly icons = { visitors: lucideUsers, add: lucidePlus };

  /**
   * El préstamo (y el ejemplar) a mostrar al llegar, p. ej. desde la página de un visitante
   * (`?prestamo=&linea=`, con su nombre como `search` en el estado de la navegación).
   */
  protected readonly arrival = readArrival();

  protected readonly search = signal(this.arrival.search);
  private readonly query = debounced(this.search);
  // Al llegar a uno, todos, porque puede estar cerrado.
  protected readonly status = signal(FILTERS[this.arrival.loan ? 0 : 1].status);
  protected readonly filters = FILTERS;

  /** Cifras de la biblioteca de trabajo, en la cabecera. */
  protected readonly stats = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.service.stats(params),
  });
  protected readonly statCards: Stat<keyof LoanStats>[] = [
    { key: 'closed', label: 'Cerrados', icon: lucideCircleCheck },
    { key: 'overdue', label: 'Vencidos', icon: lucideClockAlert },
    { key: 'open', label: 'En curso', icon: lucideCircleDashed },
  ];

  private readonly page = viewChild(ListPage);
  protected readonly loans = pagedList({
    // Sin biblioteca (aún cargando) no se pide nada.
    criteria: computed(() => {
      const library = this.library.current();
      return library && { library, search: this.query(), status: this.status() };
    }),
    load: (params) => this.service.list(params),
    end: () => this.page()?.end(),
  });

  protected readonly selection = listSelection(
    this.loans.items,
    this.library.current,
    this.arrival.loan,
  );

  constructor() {
    // Pide páginas hasta que llegue el de `arrival`, mientras siga siendo el elegido.
    effect(() => {
      const id = this.arrival.loan;
      if (!id || this.selection.pickedId() !== id || this.selection.picked()) return;
      if (this.loans.loaded() && this.loans.hasMore() && this.loans.more() === 'idle') {
        this.loans.loadMore();
      }
    });
  }

  /** Una devolución puede cerrar el préstamo y cambiar las cifras. */
  protected onChanged(loan: Loan) {
    this.loans.patch(loan);
    this.stats.reload();
  }
}

/** Lo que trae la ruta al llegar. Se llama al construir la página. */
function readArrival() {
  const query = inject(ActivatedRoute).snapshot.queryParamMap;
  const search: unknown = inject(Router).currentNavigation()?.extras.state?.['search'];
  return {
    loan: Number(query.get('prestamo')) || undefined,
    line: Number(query.get('linea')) || undefined,
    search: typeof search === 'string' ? search : '',
  };
}
