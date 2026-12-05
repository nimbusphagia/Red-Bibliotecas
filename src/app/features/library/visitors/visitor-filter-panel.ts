import { Component, computed, inject, resource, type WritableSignal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSlidersHorizontal } from '@ng-icons/lucide';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { REPUTATIONS, type Reputation, type VisitorFilters } from './visitor';
import { VisitorService } from './visitor.service';

export interface VisitorFilterPanelData {
  filters: WritableSignal<VisitorFilters>;
}

/**
 * Diálogo de filtros de visitantes:
 * `inject(HlmDialogService).open(VisitorFilterPanel, { context: { filters } })`.
 * Cada cambio se aplica al momento. La reputación también está en la lista, de a una.
 */
@Component({
  selector: 'app-visitor-filter-panel',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmNativeSelectImports,
    NgIcon,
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
      <div hlmField role="radiogroup" aria-labelledby="filter-role">
        <span hlmFieldLabel id="filter-role">Rol</span>
        <ul class="flex flex-wrap gap-2">
          @for (o of roleOptions(); track o.label) {
            @let checked = o.role?.id === f.role?.id;
            <li class="flex">
              <button
                hlmBadge
                type="button"
                variant="outline"
                role="radio"
                class="h-7 px-2.5 hover:bg-accent hover:text-accent-foreground"
                [class]="
                  checked
                    ? 'border-primary bg-accent text-accent-foreground'
                    : 'border-foreground/35 text-foreground/80'
                "
                [attr.aria-checked]="checked"
                (click)="set({ role: o.role })"
              >
                {{ o.label }}
              </button>
            </li>
          }
        </ul>
      </div>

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

      <!-- Varias a la vez; sin ninguna, todas. -->
      <div hlmField role="group" aria-labelledby="filter-reputation">
        <span hlmFieldLabel id="filter-reputation">Reputación</span>
        <ul class="flex flex-wrap gap-2">
          @for (key of reputationKeys; track key) {
            @let pressed = !!f.reputation?.includes(key);
            <li class="flex">
              <button
                hlmBadge
                type="button"
                variant="outline"
                class="h-7 px-2.5 hover:bg-accent hover:text-accent-foreground"
                [class]="
                  pressed
                    ? 'border-primary bg-accent text-accent-foreground'
                    : 'border-foreground/35 text-foreground/80'
                "
                [attr.aria-pressed]="pressed"
                (click)="toggleReputation(key)"
              >
                {{ reputations[key].label }}
              </button>
            </li>
          }
        </ul>
      </div>
    </div>

    <div hlmDialogFooter>
      <button
        hlmBtn
        type="button"
        variant="outline"
        (click)="set({ role: undefined, grade: undefined, reputation: undefined })"
      >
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

  protected readonly roles = resource({
    loader: () => this.service.roles(),
    defaultValue: [],
  });
  /** "Todos" y luego cada rol. */
  protected readonly roleOptions = computed(() => [
    { label: 'Todos', role: undefined },
    ...this.roles.value().map((role) => ({ label: role.label, role })),
  ]);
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

  protected readonly reputations = REPUTATIONS;
  protected readonly reputationKeys = Object.keys(REPUTATIONS) as Reputation[];

  /**
   * Pone o quita una, en el orden de `REPUTATIONS` (así se leen en el chip); sin ninguna,
   * el filtro deja de estar puesto.
   */
  protected toggleReputation(r: Reputation) {
    const current = this.filters().reputation ?? [];
    const next = this.reputationKeys.filter((key) =>
      key === r ? !current.includes(r) : current.includes(key),
    );
    this.set({ reputation: next.length ? next : undefined });
  }

  protected set(patch: VisitorFilters) {
    this.filters.update((f) => ({ ...f, ...patch }));
  }
}
