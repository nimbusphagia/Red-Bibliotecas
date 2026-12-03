import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { lucideNotebookPen } from '@ng-icons/lucide';
import { ListPage } from '../../../layout/list-page';
import { QuickFilter } from '../../../shared/forms/quick-filter';
import type { Option } from '../../../shared/models';
import { debounced } from '../../../shared/utils/debounced';
import { matching } from '../../../shared/utils/matching';
import { pagedList } from '../../../shared/utils/paged-list';
import { WorkingLibrary } from '../working-library';
import { LOAN_STATUSES, type LoanStatus } from './loan';
import { LoanItem } from './loan-item';
import { LoanService } from './loan.service';

const STATUS_KEYS: LoanStatus[] = ['OPEN', 'OVERDUE', 'CLOSED'];
/** El id es la posición en `STATUS_KEYS`. */
const STATUS_OPTIONS = STATUS_KEYS.map((key, id): Option => ({
  id,
  label: LOAN_STATUSES[key].label,
}));

/** Lista de préstamos de la biblioteca de trabajo. */
@Component({
  selector: 'app-loan-list',
  imports: [ListPage, LoanItem, QuickFilter],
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
      [(search)]="search"
    >
      <li class="flex max-w-full">
        <app-quick-filter
          name="Estado"
          [value]="status()"
          [fetchOptions]="searchStatuses"
          (picked)="status.set($event)"
          (cleared)="status.set(undefined)"
        />
      </li>
      <ng-template #card let-loan>
        <app-loan-item [loan]="loan" />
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
  protected readonly status = signal<Option | undefined>(undefined);
  protected readonly searchStatuses = async (s: string) => matching(STATUS_OPTIONS, s);

  private readonly page = viewChild(ListPage);
  protected readonly loans = pagedList({
    // Sin biblioteca (aún cargando) no se pide nada.
    criteria: computed(() => {
      const library = this.library.current();
      const status = this.status();
      return library && { library, search: this.query(), status: status && STATUS_KEYS[status.id] };
    }),
    load: (params) => this.service.list(params),
    end: () => this.page()?.end(),
  });
}
