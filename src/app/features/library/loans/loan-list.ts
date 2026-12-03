import { Component, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { lucideNotebookPen } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { ListPage } from '../../../layout/list-page';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
import { WorkingLibrary } from '../working-library';
import { LOAN_STATUSES, type LoanStatus } from './loan';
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
  imports: [HlmBadgeImports, ListPage, LoanDetail, LoanItem],
  host: { class: 'contents' },
  template: `
    <app-list-page
      title="Préstamos"
      description="Consulta los préstamos de la biblioteca y cuáles faltan devolver."
      searchLabel="Buscar préstamos"
      searchPlaceholder="Buscar por visitante..."
      [icon]="icon"
      [list]="loans"
      [waiting]="library.libraries.isLoading()"
      [detailOpen]="!!picked()"
      [(search)]="search"
    >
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
            (changed)="loans.patch($event)"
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
}
