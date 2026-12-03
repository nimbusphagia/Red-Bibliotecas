import {
  Component,
  computed,
  inject,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import {
  lucideCircleDashed,
  lucideCircleCheck,
  lucideClockAlert,
  lucideNotebookPen,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { ListPage } from '../../../layout/list-page';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
import { WorkingLibrary } from '../working-library';
import { LOAN_STATUSES, type LoanListItem, type LoanStatus } from './loan';
import { LoanDetail } from './loan-detail';
import { LoanItem } from './loan-item';
import { LoanService } from './loan.service';

/** Sin `status`, todos. */
const FILTERS: { label: string; status?: LoanStatus }[] = [
  { label: 'Todos' },
  ...(['OPEN', 'OVERDUE', 'CLOSED'] as const).map((status) => ({
    label: LOAN_STATUSES[status].label,
    status,
  })),
];

/** Lista de préstamos de la biblioteca de trabajo. */
@Component({
  selector: 'app-loan-list',
  imports: [HlmBadgeImports, ListPage, LoanDetail, LoanItem, StatList],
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
      <!-- Cifras de la biblioteca, sin filtros; si fallan, no se muestran. -->
      @if (!stats.error()) {
        <app-stat-list
          pageAction
          label="Resumen de préstamos"
          [stats]="statCards"
          [values]="stats.value()"
        />
      }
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

  protected readonly search = signal('');
  private readonly query = debounced(this.search);
  protected readonly status = signal<LoanStatus | undefined>(undefined);
  protected readonly filters = FILTERS;

  /** Cifras de la biblioteca de trabajo, en la cabecera. */
  protected readonly stats = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.service.stats(params),
  });
  protected readonly statCards: Stat<LoanStatus>[] = [
    { key: 'OPEN', label: 'En curso', icon: lucideCircleDashed, color: 'var(--primary)' },
    { key: 'CLOSED', label: 'Cerrados', icon: lucideCircleCheck, color: 'var(--reliable)' },
    { key: 'OVERDUE', label: 'Vencidos', icon: lucideClockAlert, color: 'var(--damaged)' },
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
  protected onChanged(loan: LoanListItem) {
    this.loans.patch(loan);
    this.stats.reload();
  }
}
