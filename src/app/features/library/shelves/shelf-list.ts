import { Component, computed, inject, resource, signal, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideLibrary, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { ListPage } from '../../../layout/list-page';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { debounced } from '../../../shared/utils/debounced';
import { pagedList } from '../../../shared/utils/paged-list';
import { WorkingLibrary } from '../working-library';
import { NewShelfDialog, type NewShelfDialogData } from './new-shelf-dialog';
import type { ShelfStats } from './shelf';
import { ShelfItem } from './shelf-item';
import { ShelfService } from './shelf.service';

/** Lista de estantes de la biblioteca de trabajo, con la estructura de la de visitantes. */
@Component({
  selector: 'app-shelf-list',
  imports: [HlmButtonImports, HlmSeparatorImports, NgIcon, ListPage, ShelfItem, StatList],
  host: { class: 'contents' },
  template: `
    <app-list-page
      title="Estantes"
      description="Consulta dónde se guardan los ejemplares de la biblioteca y crea estantes nuevos."
      searchLabel="Buscar estantes"
      searchPlaceholder="Buscar por nombre o descripción..."
      searchFirst
      [icon]="icons.shelves"
      [list]="shelves"
      [waiting]="library.libraries.isLoading()"
      [(search)]="search"
    >
      <div pageAction class="ms-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
        <!-- Cifras de la biblioteca, sin búsqueda; si fallan, no se muestran. -->
        @if (!stats.error()) {
          <app-stat-list label="Resumen de estantes" [stats]="statCards" [values]="stats.value()" />
          <hlm-separator orientation="vertical" />
        }
        <button hlmBtn type="button" size="sm" [disabled]="!library.current()" (click)="add()">
          <ng-icon [svg]="icons.add" strokeWidth="2.75" />
          Nuevo
        </button>
      </div>
      <ng-template #card let-shelf>
        <app-shelf-item [shelf]="shelf" />
      </ng-template>
    </app-list-page>
  `,
})
export class ShelfList {
  private readonly service = inject(ShelfService);
  private readonly dialog = inject(HlmDialogService);
  protected readonly library = inject(WorkingLibrary);

  protected readonly icons = { shelves: lucideShelvingUnit, add: lucidePlus };

  protected readonly search = signal('');
  private readonly query = debounced(this.search);

  /** Cifras de la biblioteca de trabajo, en la cabecera. */
  protected readonly stats = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.service.stats(params),
  });
  protected readonly statCards: Stat<keyof ShelfStats>[] = [
    { key: 'total', label: 'Estantes', icon: lucideShelvingUnit },
  ];

  private readonly page = viewChild(ListPage);
  /** Sin biblioteca (aún cargando) no se pide nada. */
  protected readonly shelves = pagedList({
    criteria: computed(() => {
      const library = this.library.current();
      return library && { library, search: this.query() };
    }),
    load: (params) => this.service.list(params),
    end: () => this.page()?.end(),
  });

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Libros', link: '/libros', icon: lucideLibrary },
      { label: 'Estantes', icon: lucideShelvingUnit },
    ]);
  }

  /** Uno nuevo también cambia las cifras. */
  protected add() {
    const library = this.library.current();
    if (!library) return;
    this.dialog
      .open(NewShelfDialog, {
        closeLabel: 'Cerrar',
        context: { library } satisfies NewShelfDialogData,
      })
      .closed$.subscribe((added) => {
        if (added) {
          this.shelves.reload();
          this.stats.reload();
        }
      });
  }
}
