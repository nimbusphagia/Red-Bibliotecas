import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSearch, lucideSearchX, lucideUsers } from '@ng-icons/lucide';
import { EmptyState } from '../../../shared/ui/empty-state';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import type { Option } from '../../../shared/models';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import { debounced } from '../../../shared/utils/debounced';
import type { Visitor, VisitorRole } from '../visitors/visitor';
import { VisitorService } from '../visitors/visitor.service';

/**
 * Diálogo pequeño para buscar al visitante de un préstamo:
 * `inject(HlmDialogService).open(VisitorSearchDialog)`. Buscador, filtros de rol y
 * grado, y una lista corta de visitantes. Se cierra con el elegido, o sin nada si se
 * cancela.
 */
@Component({
  selector: 'app-visitor-search-dialog',
  imports: [
    EmptyState,
    HlmBadgeImports,
    HlmDialogImports,
    HlmInputGroupImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    NgIcon,
    RetryAlert,
    ToggleChip,
  ],
  host: { class: 'flex flex-col gap-3' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle class="flex items-center gap-2 text-lg">
        <ng-icon [svg]="icons.visitors" />
        Buscar visitante
      </h2>
    </div>
    <div class="h-px bg-border" aria-hidden="true"></div>

    <div hlmInputGroup class="h-8">
      <input
        #visitorBox
        hlmInputGroupInput
        class="h-8"
        type="search"
        autocomplete="off"
        aria-label="Buscar visitante"
        placeholder="Buscar por nombre..."
        [value]="search()"
        (input)="search.set(visitorBox.value)"
      />
      <div hlmInputGroupAddon>
        <ng-icon [svg]="icons.search" />
      </div>
    </div>

    <!-- Como los filtros de las listas: un rol a la vez; sin ninguno, todos. -->
    <ul class="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Rol">
      @for (o of roleOptions(); track o.label) {
        @let checked = o.role?.id === role()?.id;
        <li class="flex">
          <button
            hlmBadge
            type="button"
            variant="outline"
            role="radio"
            appToggleChip
            [pressed]="checked"
            [attr.aria-checked]="checked"
            (click)="setRole(o.role)"
          >
            {{ o.label }}
          </button>
        </li>
      }
      <!-- El grado solo vale para los roles que lo llevan (los estudiantes). -->
      @if (gradeApplies()) {
        <li class="ms-auto flex">
          <label for="visitor-grade" class="sr-only">Grado</label>
          <hlm-native-select
            size="sm"
            selectId="visitor-grade"
            [value]="grade()?.id?.toString() ?? ''"
            (valueChange)="grade.set(find(grades.value(), $event))"
          >
            <option hlmNativeSelectOption value="">Todos los grados</option>
            @for (o of grades.value(); track o.id) {
              <option hlmNativeSelectOption [value]="o.id" [selected]="o.id === grade()?.id">
                {{ o.label }}
              </option>
            }
          </hlm-native-select>
        </li>
      }
    </ul>

    <!-- Alto fijo: el diálogo no salta mientras llegan los resultados. -->
    <div class="relative h-72 overflow-y-auto rounded-md border">
      @if (found.error()) {
        <app-retry-alert
          class="p-3"
          message="No se pudieron cargar los visitantes"
          (retry)="found.reload()"
        />
      } @else if (pending()) {
        <ul role="status" aria-label="Buscando visitantes" [class]="list">
          @for (i of placeholders; track i) {
            <li [class]="row">
              <div hlmSkeleton class="h-4 w-40"></div>
              <div hlmSkeleton class="h-3 w-20"></div>
            </li>
          }
        </ul>
      } @else if (found.value().length) {
        <ul aria-label="Visitantes" [class]="list">
          @for (v of found.value(); track v.id) {
            <li class="flex">
              <button
                type="button"
                [class]="row + ' focus-ring hover:bg-accent'"
                (click)="ref.close(v)"
              >
                <span class="truncate font-medium">{{ v.name }}</span>
                @if (v.grade; as g) {
                  <span class="truncate text-xs text-muted-foreground">{{ g.label }}</span>
                }
              </button>
            </li>
          }
        </ul>
      } @else {
        @if (search().trim() || role() || grade()) {
          <!-- Grid para que ocupe todo el alto de la lista. -->
          <div class="grid h-full p-3">
            <app-empty-state
              title="Sin resultados"
              description="Prueba con otra búsqueda o quita algún filtro."
              [icon]="emptyIcon"
            />
          </div>
        } @else {
          <p class="p-3 text-sm text-muted-foreground">No hay visitantes.</p>
        }
      }
    </div>
  `,
})
export class VisitorSearchDialog {
  /** Sin resultados de la búsqueda, como en las listas (ver `ListPage`). */
  protected readonly emptyIcon = lucideSearchX;
  private readonly visitors = inject(VisitorService);
  protected readonly ref = inject<BrnDialogRef<Visitor>>(BrnDialogRef);

  protected readonly roles = resource({
    loader: () => this.visitors.roles(),
    defaultValue: [],
  });
  protected readonly grades = resource({
    loader: () => this.visitors.grades(),
    defaultValue: [],
  });
  protected readonly role = signal<VisitorRole | undefined>(undefined);
  protected readonly grade = signal<Option | undefined>(undefined);
  /** "Todos" y luego cada rol, como en el panel de filtros de visitantes. */
  protected readonly roleOptions = computed(() => [
    { label: 'Todos', role: undefined },
    ...this.roles.value().map((role) => ({ label: role.label, role })),
  ]);
  /** Sin rol, o con uno que lleva grado. */
  protected readonly gradeApplies = computed(() => this.role()?.requiresGrade ?? true);

  protected readonly search = signal('');
  private readonly query = debounced(computed(() => this.search().trim()));
  protected readonly found = resource({
    params: () => ({ search: this.query(), role: this.role(), grade: this.grade() }),
    loader: async ({ params }) =>
      (await this.visitors.list({ ...params, limit: 10, offset: 0 })).items,
    defaultValue: [],
  });
  /** Mientras corre la pausa ya no valen los resultados anteriores. */
  protected readonly pending = computed(
    () => this.search().trim() !== this.query() || this.found.isLoading(),
  );
  protected readonly icons = { search: lucideSearch, visitors: lucideUsers };
  protected readonly placeholders = [1, 2, 3, 4];
  /** Como las filas de ejemplares: con borde y fondo suave, una debajo de otra. */
  protected readonly list = 'flex flex-col gap-2 p-3';
  protected readonly row =
    'flex w-full min-w-0 items-center justify-between gap-3 rounded-md border bg-muted/10 px-3 py-2 text-start text-sm';
  private readonly visitorBox = viewChild.required<ElementRef<HTMLInputElement>>('visitorBox');

  constructor() {
    // Al abrirse, el cursor ya está en el buscador.
    afterNextRender(() => this.visitorBox().nativeElement.focus());
  }

  /** Con un rol sin grado, el grado deja de filtrar. */
  protected setRole(role: VisitorRole | undefined) {
    this.role.set(role);
    if (role && !role.requiresGrade) this.grade.set(undefined);
  }

  /** La opción elegida en un select; la vacía es "sin filtro". */
  protected find<T extends { id: number }>(
    options: T[],
    value: string | null | undefined,
  ): T | undefined {
    return value ? options.find((o) => o.id === Number(value)) : undefined;
  }
}
