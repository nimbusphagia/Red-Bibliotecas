import { Component, inject, resource, type WritableSignal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSlidersHorizontal } from '@ng-icons/lucide';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import type { LabelState } from '../copies/copy';
import { ShelfService } from '../shelves/shelf.service';
import { WorkingLibrary } from '../working-library';
import { LABEL_STATES, type LabelFilters } from './label';

export interface LabelFilterPanelData {
  filters: WritableSignal<LabelFilters>;
}

/**
 * Diálogo de filtros de tejuelos:
 * `inject(HlmDialogService).open(LabelFilterPanel, { context: { filters } })`.
 * Cada cambio se aplica al momento. Algunos estados también están en la lista.
 */
@Component({
  selector: 'app-label-filter-panel',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmNativeSelectImports,
    NgIcon,
    ToggleChip,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    @let f = filters();
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="flex items-center gap-2 text-lg">
        <ng-icon [svg]="filtersIcon" />
        Filtros
      </h2>
    </div>

    <div hlmFieldGroup class="gap-5">
      <!-- Uno a la vez; sin ninguno, todos. -->
      <div hlmField role="radiogroup" aria-labelledby="filter-state">
        <span hlmFieldLabel id="filter-state">Tejuelo</span>
        <ul class="flex flex-wrap gap-2">
          @for (o of stateOptions; track o.label) {
            @let checked = o.state === f.state;
            <li class="flex">
              <button
                hlmBadge
                type="button"
                variant="outline"
                role="radio"
                appToggleChip
                [pressed]="checked"
                [attr.aria-checked]="checked"
                (click)="set({ state: o.state })"
              >
                {{ o.label }}
              </button>
            </li>
          }
        </ul>
      </div>

      <div hlmField>
        <label hlmFieldLabel for="filter-shelf">Estantería</label>
        <hlm-native-select
          class="w-full"
          selectId="filter-shelf"
          [value]="f.shelf?.id?.toString() ?? ''"
          (valueChange)="setShelf($event)"
        >
          <option hlmNativeSelectOption value="">Todas</option>
          @for (s of shelves.value(); track s.id) {
            <option hlmNativeSelectOption [value]="s.id" [selected]="s.id === f.shelf?.id">
              {{ s.name }}
            </option>
          }
        </hlm-native-select>
      </div>
    </div>

    <div hlmDialogFooter>
      <button
        hlmBtn
        type="button"
        variant="outline"
        (click)="set({ state: undefined, shelf: undefined })"
      >
        Limpiar
      </button>
      <button hlmBtn type="button" (click)="ref.close()">Listo</button>
    </div>
  `,
})
export class LabelFilterPanel {
  private readonly service = inject(ShelfService);
  private readonly library = inject(WorkingLibrary);
  protected readonly ref = inject(BrnDialogRef);
  protected readonly filters = injectBrnDialogContext<LabelFilterPanelData>().filters;
  protected readonly filtersIcon = lucideSlidersHorizontal;

  /** "Todos" y luego cada estado. */
  protected readonly stateOptions: { label: string; state?: LabelState }[] = [
    { label: 'Todos' },
    ...(Object.entries(LABEL_STATES) as [LabelState, string][]).map(([state, label]) => ({
      label,
      state,
    })),
  ];
  /** Las de la biblioteca de trabajo, la general primero. */
  protected readonly shelves = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.service.all(params),
    defaultValue: [],
  });

  /** La vacía es "sin filtro". */
  protected setShelf(value: string | null | undefined) {
    const shelf = value ? this.shelves.value().find((s) => s.id === Number(value)) : undefined;
    this.set({ shelf: shelf && { id: shelf.id, name: shelf.name } });
  }

  protected set(patch: LabelFilters) {
    this.filters.update((f) => ({ ...f, ...patch }));
  }
}
