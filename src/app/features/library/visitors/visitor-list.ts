import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideNotebookPen, lucidePlus, lucideUsers } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { ListPage } from '../../../layout/list-page';
import { QuickFilter } from '../../../shared/forms/quick-filter';
import type { Option } from '../../../shared/models';
import { debounced } from '../../../shared/utils/debounced';
import { matching } from '../../../shared/utils/matching';
import { pagedList } from '../../../shared/utils/paged-list';
import { NewVisitorDialog } from './new-visitor-dialog';
import { STATUSES, type VisitorFilters } from './visitor';
import { VisitorItem } from './visitor-item';
import { VisitorService } from './visitor.service';

/** Lista de visitantes de la institución. */
@Component({
  selector: 'app-visitor-list',
  imports: [HlmButtonImports, NgIcon, ListPage, QuickFilter, VisitorItem],
  host: { class: 'contents' },
  template: `
    <app-list-page
      title="Visitantes"
      description="Busca a quienes usan la biblioteca y registra a los nuevos."
      searchLabel="Buscar visitantes"
      searchPlaceholder="Buscar por nombre..."
      [icon]="icons.visitors"
      [list]="visitors"
      [(search)]="search"
    >
      <button pageAction hlmBtn type="button" size="sm" class="ms-auto" (click)="add()">
        <ng-icon [svg]="icons.add" strokeWidth="2.75" />
        Nuevo
      </button>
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
      <ng-template #card let-visitor>
        <app-visitor-item [visitor]="visitor" (filterBy)="applyFilter($event)" />
      </ng-template>
    </app-list-page>
  `,
})
export class VisitorList {
  private readonly service = inject(VisitorService);
  private readonly dialog = inject(HlmDialogService);

  protected readonly icons = { visitors: lucideUsers, add: lucidePlus };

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
