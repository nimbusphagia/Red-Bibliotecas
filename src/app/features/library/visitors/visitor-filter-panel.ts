import { Component, inject, resource, type WritableSignal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSlidersHorizontal } from '@ng-icons/lucide';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import type { VisitorFilters } from './visitor';
import { VisitorService } from './visitor.service';

export interface VisitorFilterPanelData {
  filters: WritableSignal<VisitorFilters>;
}

/**
 * Diálogo de filtros de visitantes:
 * `inject(HlmDialogService).open(VisitorFilterPanel, { context: { filters } })`.
 * Cada cambio se aplica al momento. El rol no está: va en la lista.
 */
@Component({
  selector: 'app-visitor-filter-panel',
  imports: [HlmButtonImports, HlmDialogImports, HlmFieldImports, HlmNativeSelectImports, NgIcon],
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
      <div hlmField>
        <label hlmFieldLabel for="filter-grade">Grado</label>
        <hlm-native-select
          class="w-full"
          selectId="filter-grade"
          [value]="f.grade?.id?.toString() ?? ''"
          (valueChange)="set({ grade: find(grades.value(), $event) })"
        >
          <option hlmNativeSelectOption value="">Todos</option>
          @for (o of grades.value(); track o.id) {
            <option hlmNativeSelectOption [value]="o.id" [selected]="o.id === f.grade?.id">
              {{ o.label }}
            </option>
          }
        </hlm-native-select>
      </div>
    </div>

    <div hlmDialogFooter>
      <button hlmBtn type="button" variant="outline" (click)="set({ grade: undefined })">
        Limpiar
      </button>
      <button hlmBtn type="button" (click)="ref.close()">Listo</button>
    </div>
  `,
})
export class VisitorFilterPanel {
  private readonly service = inject(VisitorService);
  protected readonly ref = inject(BrnDialogRef);
  protected readonly filters = injectBrnDialogContext<VisitorFilterPanelData>().filters;
  protected readonly filtersIcon = lucideSlidersHorizontal;

  protected readonly grades = resource({
    loader: () => this.service.grades(),
    defaultValue: [],
  });

  /** La opción elegida en un select; la vacía es "sin filtro". */
  protected find<T extends { id: number }>(
    options: T[],
    value: string | null | undefined,
  ): T | undefined {
    return value ? options.find((o) => o.id === Number(value)) : undefined;
  }

  protected set(patch: VisitorFilters) {
    this.filters.update((f) => ({ ...f, ...patch }));
  }
}
