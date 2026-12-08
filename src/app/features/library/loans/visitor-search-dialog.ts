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
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import { debounced } from '../../../shared/utils/debounced';
import { REPUTATIONS, type Visitor, type VisitorRole } from '../visitors/visitor';
import { VisitorService } from '../visitors/visitor.service';

/**
 * Diálogo pequeño para buscar al visitante de un préstamo:
 * `inject(HlmDialogService).open(VisitorSearchDialog)`. Buscador, filtro de rol y una
 * lista corta de visitantes, con su rol, grado y reputación. Se cierra con el elegido, o
 * sin nada si se cancela.
 */
@Component({
  selector: 'app-visitor-search-dialog',
  imports: [
    EmptyState,
    HlmBadgeImports,
    HlmDialogImports,
    HlmInputGroupImports,
    HlmSkeletonImports,
    NgIcon,
    RetryAlert,
    StatusBadge,
    ToggleChip,
  ],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <div hlmDialogHeader class="-mb-1">
      <h2 hlmDialogTitle class="flex items-center gap-2 text-base">
        <ng-icon [svg]="icons.visitors" />
        Buscar visitante
      </h2>
    </div>
    <div class="h-px bg-border" aria-hidden="true"></div>

    <div class="flex items-center gap-3">
      <div hlmInputGroup class="h-8 min-w-0 flex-1">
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
      <ul class="flex shrink-0 items-center gap-2" role="radiogroup" aria-label="Rol">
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
              (click)="role.set(o.role)"
            >
              {{ o.label }}
            </button>
          </li>
        }
      </ul>
    </div>

    <!-- Alto fijo: el diálogo no salta mientras llegan los resultados. -->
    <div
      class="relative h-72 [scrollbar-width:none] overflow-y-auto rounded-md border bg-[color-mix(in_oklab,var(--card),var(--popover)_40%)]"
    >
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
              <div class="flex flex-col gap-1.5">
                <div hlmSkeleton class="h-4 w-40"></div>
                <div hlmSkeleton class="h-3 w-28"></div>
              </div>
              <div hlmSkeleton class="h-5 w-20 rounded-full"></div>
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
                <span class="flex min-w-0 flex-col gap-0.5">
                  <span class="truncate font-medium">{{ v.name }}</span>
                  <span class="truncate text-xs text-muted-foreground">
                    {{ v.role.label }}{{ v.grade ? ' · ' + v.grade.label : '' }}
                  </span>
                </span>
                <app-status-badge name="Reputación" [status]="reputations[v.reputation]" />
              </button>
            </li>
          }
        </ul>
      } @else {
        @if (search().trim() || role()) {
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
  protected readonly role = signal<VisitorRole | undefined>(undefined);
  /** "Todos" y luego cada rol, como en el panel de filtros de visitantes. */
  protected readonly roleOptions = computed(() => [
    { label: 'Todos', role: undefined },
    ...this.roles.value().map((role) => ({ label: role.label, role })),
  ]);
  protected readonly reputations = REPUTATIONS;

  protected readonly search = signal('');
  private readonly query = debounced(computed(() => this.search().trim()));
  protected readonly found = resource({
    params: () => ({ search: this.query(), role: this.role() }),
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
}
