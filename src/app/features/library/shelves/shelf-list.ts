import {
  Component,
  computed,
  inject,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowRightLeft, lucideLibrary, lucidePlus } from '@ng-icons/lucide';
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
import type { Shelf, ShelfStats } from './shelf';
import { ShelfDialog, type ShelfDialogData } from './shelf-dialog';
import { ShelfDetail } from './shelf-detail';
import { ShelfItem } from './shelf-item';
import { ShelfService } from './shelf.service';

/**
 * Lista de estantes de la biblioteca de trabajo y, como en la de préstamos, los ejemplares del
 * elegido al lado. Con `:id`, ese viene elegido.
 */
@Component({
  selector: 'app-shelf-list',
  imports: [
    HlmButtonImports,
    HlmSeparatorImports,
    NgIcon,
    ListPage,
    ShelfDetail,
    ShelfItem,
    StatList,
  ],
  host: { class: 'contents' },
  template: `
    <app-list-page
      title="Estantería"
      description="Consulta dónde se guardan los ejemplares de la biblioteca y crea estantes nuevos."
      searchLabel="Buscar estantes"
      searchPlaceholder="Buscar por nombre o descripción..."
      searchFirst
      narrowList
      [icon]="icons.shelves"
      [list]="shelves"
      [waiting]="library.libraries.isLoading()"
      [detailOpen]="!!picked()"
      [(search)]="search"
    >
      <div pageAction class="ms-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
        <!-- Cifras de la biblioteca, sin búsqueda; si fallan, no se muestran. -->
        @if (!stats.error()) {
          <app-stat-list label="Resumen de estantes" [stats]="statCards" [values]="stats.value()" />
          <hlm-separator orientation="vertical" />
        }
        <div class="flex gap-2">
          <!-- Aún no hace nada. -->
          <button hlmBtn type="button" variant="outline" size="sm" [disabled]="!library.current()">
            <ng-icon [svg]="icons.reorganize" />
            Reorganizar
          </button>
          <button
            hlmBtn
            type="button"
            size="sm"
            [disabled]="!library.current()"
            (click)="openDialog()"
          >
            <ng-icon [svg]="icons.add" strokeWidth="2.75" />
            Nuevo
          </button>
        </div>
      </div>
      <ng-template #card let-shelf>
        <app-shelf-item
          [shelf]="shelf"
          [selected]="shelf.id === selected()?.id"
          (picked)="pickedId.set(shelf.id)"
        />
      </ng-template>
      <ng-template #detail>
        @if (selected(); as shelf) {
          <app-shelf-detail
            [shelf]="shelf"
            (closed)="pickedId.set(undefined)"
            (edit)="openDialog(shelf)"
          />
        }
      </ng-template>
    </app-list-page>
  `,
})
export class ShelfList {
  private readonly service = inject(ShelfService);
  private readonly dialog = inject(HlmDialogService);
  protected readonly library = inject(WorkingLibrary);

  protected readonly icons = {
    shelves: lucideShelvingUnit,
    add: lucidePlus,
    reorganize: lucideArrowRightLeft,
  };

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

  /** El que se pulsó o el de la ruta; al cambiar de biblioteca, ninguno. */
  private readonly routeId =
    Number(inject(ActivatedRoute).snapshot.paramMap.get('id')) || undefined;
  protected readonly pickedId = linkedSignal<unknown, number | undefined>({
    source: this.library.current,
    computation: (_, previous) => (previous?.source ? undefined : this.routeId),
  });
  /** Si deja de estar en la lista (p. ej. al buscar), ya no cuenta. */
  protected readonly picked = computed(() =>
    this.shelves.items().find((s) => s.id === this.pickedId()),
  );
  /**
   * El que se muestra: sin pulsar ninguno, el primero. Al cambiar de biblioteca, la
   * lista aún trae los de la anterior.
   */
  protected readonly selected = computed(
    () =>
      this.picked() ?? this.shelves.items().find((s) => s.libraryId === this.library.current()?.id),
  );

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Libros', link: '/libros', icon: lucideLibrary },
      { label: 'Estantería', icon: lucideShelvingUnit },
    ]);
  }

  /** Para crear uno o, con `shelf`, editarlo. Uno nuevo también cambia las cifras. */
  protected openDialog(shelf?: Shelf) {
    const library = this.library.current();
    if (!library) return;
    this.dialog
      .open(ShelfDialog, {
        closeLabel: 'Cerrar',
        context: { library, shelf } satisfies ShelfDialogData,
      })
      .closed$.subscribe((saved) => {
        if (saved) {
          this.shelves.reload();
          if (!shelf) this.stats.reload();
        }
      });
  }
}
