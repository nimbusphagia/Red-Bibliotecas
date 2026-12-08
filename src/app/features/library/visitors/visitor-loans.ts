import { Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowDown, lucideArrowUpRight, lucideSearchX } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import type { Crumb } from '../../../layout/breadcrumbs';
import { EmptyState } from '../../../shared/ui/empty-state';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { formatDate } from '../../../shared/utils/date';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { ToggleChip } from '../../../shared/ui/toggle-chip';
import { pagedList } from '../../../shared/utils/paged-list';
import { WorkingLibrary } from '../working-library';
import { LOAN_STATUSES, type LoanStatus } from '../loans/loan';
import { LOAN_LINE_COLUMNS, LoanLineRow } from '../loans/loan-line-row';
import { LoanService } from '../loans/loan.service';

/** Sin estados, todos. Aquí los vencidos no cuentan como en curso. */
const FILTERS: { label: string; status: LoanStatus[] }[] = [
  { label: 'Todos', status: [] },
  { label: LOAN_STATUSES.OPEN.label, status: ['OPEN'] },
  { label: 'Vencidos', status: ['OVERDUE'] },
  { label: 'Cerrados', status: ['CLOSED'] },
];

/**
 * Historial de préstamos de un visitante en la biblioteca de trabajo, en su página:
 * una tarjeta por préstamo con sus fechas, su estado y sus ejemplares, como en el detalle del préstamo;
 * cada uno lleva a ese préstamo en la página de préstamos, para devolverlo allí.
 */
@Component({
  selector: 'app-visitor-loans',
  imports: [
    EmptyState,
    HlmBadgeImports,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LoanLineRow,
    NgIcon,
    RetryAlert,
    RouterLink,
    StatusBadge,
    ToggleChip,
  ],
  // Apilado, la página crece; en fila, hace scroll en el alto que deja la página.
  host: {
    class: 'relative flex flex-col @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:overflow-y-auto',
  },
  template: `
    <!-- Filtros por estado; quedan arriba al hacer scroll. Las cifras, en la cabecera de la página. -->
    <ul class="sticky top-0 z-10 flex flex-wrap gap-2 bg-card px-3 pt-3 pb-1" aria-label="Filtros">
      @for (filter of filters; track filter.label) {
        <li>
          <button
            hlmBadge
            type="button"
            variant="outline"
            appToggleChip
            [pressed]="status() === filter.status"
            [attr.aria-pressed]="status() === filter.status"
            (click)="status.set(filter.status)"
          >
            {{ filter.label }}
          </button>
        </li>
      }
    </ul>

    @if (loans.error()) {
      <app-retry-alert
        class="px-4 py-3"
        message="No se pudieron cargar los préstamos"
        (retry)="loans.reload()"
      />
    } @else if (loading()) {
      <div role="status" aria-label="Cargando préstamos" class="flex flex-col gap-2 p-3">
        @for (i of [1, 2, 3]; track i) {
          <div hlmSkeleton class="h-20 w-full"></div>
        }
      </div>
    } @else {
      <ul
        class="flex flex-1 flex-col gap-2 p-3 transition-opacity"
        [class.opacity-50]="loans.isLoading()"
        [attr.aria-busy]="loans.isLoading()"
      >
        @for (loan of loans.items(); track loan.id) {
          <li class="@container flex flex-col gap-2 rounded-md border px-3 py-2.5 text-sm">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>Prestado el {{ date(loan.createdAt) }}</span>
              <span>Vence el {{ date(loan.expiresBy) }}</span>
              <app-status-badge class="ms-auto" name="Estado" [status]="statuses[loan.status]" />
            </div>
            <ul [class]="list" aria-label="Ejemplares prestados">
              @for (line of loan.lines; track line.id) {
                <li app-loan-line-row [line]="line" [from]="from()">
                  <!-- Se devuelve en la página de préstamos, con el préstamo elegido. -->
                  @let open = !line.resolvedAt;
                  <a
                    hlmBtn
                    size="icon-sm"
                    class="size-7"
                    routerLink="/prestamos"
                    [variant]="open ? 'default' : 'outline'"
                    [queryParams]="{ prestamo: loan.id, linea: open ? line.id : null }"
                    [attr.aria-label]="
                      open ? 'Devolver el ejemplar ' + line.copyId : 'Ver el préstamo #' + loan.id
                    "
                    [hlmTooltip]="open ? 'Devolver' : 'Ver préstamo'"
                  >
                    <ng-icon [svg]="open ? icons.return : icons.loan" />
                  </a>
                </li>
              }
            </ul>
          </li>
        } @empty {
          <!-- Como en las listas: el aviso de sin resultados, con todo el alto que queda. -->
          <li class="grid flex-1">
            <app-empty-state
              title="Sin resultados"
              [description]="
                status() === filters[0].status
                  ? 'No tiene préstamos en esta biblioteca.'
                  : 'No tiene préstamos con este estado.'
              "
              [icon]="icons.empty"
            />
          </li>
        }
      </ul>
      @if (loans.hasMore()) {
        <div #end role="status" class="flex justify-center px-3 pb-3 text-sm text-muted-foreground">
          @if (loans.more() === 'loading') {
            Cargando más...
          } @else {
            <button hlmBtn type="button" variant="outline" size="sm" (click)="loans.loadMore()">
              {{ loans.more() === 'error' ? 'Reintentar' : 'Cargar más' }}
            </button>
          }
        </div>
      }
    }
  `,
})
export class VisitorLoans {
  private readonly service = inject(LoanService);
  private readonly library = inject(WorkingLibrary);

  readonly visitorId = input.required<number>();
  /** Las migas de la página, que la del libro pone delante de su título. */
  readonly from = input<readonly Crumb[]>();

  protected readonly filters = FILTERS;
  protected readonly status = signal(FILTERS[0].status);

  private readonly end = viewChild<ElementRef<HTMLElement>>('end');
  protected readonly loans = pagedList({
    // Sin biblioteca (aún cargando) no se pide nada.
    criteria: () => {
      const library = this.library.current();
      return library && { visitorId: this.visitorId(), library, status: this.status() };
    },
    load: (params) => this.service.list(params),
    end: this.end,
    // Al cambiar de filtro se siguen viendo, apagados, hasta que llegan los nuevos.
    keep: (previous, next) => previous.visitorId === next.visitorId,
  });
  protected readonly loading = computed(
    () => !this.loans.loaded() && (this.loans.isLoading() || this.library.libraries.isLoading()),
  );

  protected readonly statuses = LOAN_STATUSES;
  protected readonly date = formatDate;
  protected readonly icons = {
    return: lucideArrowDown,
    loan: lucideArrowUpRight,
    empty: lucideSearchX,
  };
  /** Como la de los ejemplares del préstamo, sin el padding: ya lo pone la tarjeta. */
  protected readonly list = `grid gap-y-2 ${LOAN_LINE_COLUMNS}`;
}
