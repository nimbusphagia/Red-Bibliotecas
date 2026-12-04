import {
  Component,
  computed,
  inject,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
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
import { ListPage } from '../../../layout/list-page';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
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
      [detailOpen]="!!picked()"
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
          <!-- Temporal: aún no hace nada. -->
          <button hlmBtn type="button" size="sm">
            <ng-icon [svg]="icons.add" strokeWidth="2.75" />
            Nuevo
          </button>
        </div>
      </div>
      @for (filter of filters; track filter.label) {
        <li class="flex max-w-full">
          <button
            hlmBadge
            type="button"
            variant="outline"
            class="h-7 px-2.5 hover:bg-accent hover:text-accent-foreground"
            [class]="
              status() === filter.status
                ? 'border-primary bg-accent text-accent-foreground'
                : 'border-foreground/35 text-foreground/80'
            "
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
          [selected]="loan.id === selected()?.id"
          (picked)="pickedId.set(loan.id)"
        />
      </ng-template>
      <ng-template #detail>
        @if (selected(); as loan) {
          <app-loan-detail
            [loan]="loan"
            (changed)="onChanged($event)"
            (closed)="pickedId.set(undefined)"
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

  protected readonly search = signal('');
  private readonly query = debounced(this.search);
  protected readonly status = signal(FILTERS[1].status);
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

  /** El que se pulsó; al cambiar de biblioteca, ninguno. */
  protected readonly pickedId = linkedSignal<unknown, number | undefined>({
    source: this.library.current,
    computation: () => undefined,
  });
  /** Si deja de estar en la lista (p. ej. al filtrar), ya no cuenta. */
  protected readonly picked = computed(() =>
    this.loans.items().find((l) => l.id === this.pickedId()),
  );
  /**
   * El que se muestra: sin pulsar ninguno, el primero. Al cambiar de biblioteca, la
   * lista aún trae los de la anterior.
   */
  protected readonly selected = computed(
    () =>
      this.picked() ?? this.loans.items().find((l) => l.libraryId === this.library.current()?.id),
  );

  /** Una devolución puede cerrar el préstamo y cambiar las cifras. */
  protected onChanged(loan: Loan) {
    this.loans.patch(loan);
    this.stats.reload();
  }
}
