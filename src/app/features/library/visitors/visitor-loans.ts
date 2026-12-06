import { Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import type { Crumb } from '../../../layout/breadcrumbs';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { formatDate } from '../../../shared/utils/date';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { pagedList } from '../../../shared/utils/paged-list';
import { WorkingLibrary } from '../working-library';
import { LOAN_OUTCOMES, LOAN_STATUSES, type LoanLine } from '../loans/loan';
import { LoanService } from '../loans/loan.service';

/**
 * Historial de préstamos de un visitante en la biblioteca de trabajo, en su página:
 * una tarjeta por préstamo con sus fechas, su estado y qué pasó con cada libro.
 */
@Component({
  selector: 'app-visitor-loans',
  imports: [HlmButtonImports, HlmSkeletonImports, RetryAlert, RouterLink, StatusBadge],
  // Apilado, la página crece; en fila, hace scroll en el alto que deja la página.
  host: { class: 'relative block @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:overflow-y-auto' },
  template: `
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
        class="flex flex-col gap-2 p-3 transition-opacity"
        [class.opacity-50]="loans.isLoading()"
        [attr.aria-busy]="loans.isLoading()"
      >
        @for (loan of loans.items(); track loan.id) {
          <li class="flex flex-col gap-2 rounded-md border bg-muted/40 px-3 py-2.5 text-sm">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>Prestado el {{ date(loan.createdAt) }}</span>
              <span>Vence el {{ date(loan.expiresBy) }}</span>
              <app-status-badge class="ms-auto" name="Estado" [status]="statuses[loan.status]" />
            </div>
            <ul class="flex flex-col gap-1">
              @for (line of loan.lines; track line.id) {
                <li class="flex items-baseline justify-between gap-4">
                  <a
                    class="min-w-0 truncate rounded-sm focus-ring hover:underline"
                    [routerLink]="['/libros', line.bookId]"
                    [state]="{ from: from() }"
                  >
                    {{ line.bookTitle ?? 'Libro' }}
                  </a>
                  <span class="shrink-0 text-xs text-muted-foreground">{{ outcome(line) }}</span>
                </li>
              }
            </ul>
          </li>
        } @empty {
          <li class="px-1 text-sm text-muted-foreground">No tiene préstamos en esta biblioteca.</li>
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

  private readonly end = viewChild<ElementRef<HTMLElement>>('end');
  protected readonly loans = pagedList({
    // Sin biblioteca (aún cargando) no se pide nada.
    criteria: () => {
      const library = this.library.current();
      return library && { visitorId: this.visitorId(), library };
    },
    load: (params) => this.service.list(params),
    end: this.end,
  });
  protected readonly loading = computed(
    () => !this.loans.loaded() && (this.loans.isLoading() || this.library.libraries.isLoading()),
  );

  protected readonly statuses = LOAN_STATUSES;
  protected readonly date = formatDate;

  /** Qué pasó con el ejemplar, cuándo y con cuánto retraso. */
  protected outcome(line: LoanLine): string {
    if (!line.outcome || !line.resolvedAt) return 'Sin devolver';
    const text = `${LOAN_OUTCOMES[line.outcome].label} el ${this.date(line.resolvedAt)}`;
    if (!line.daysLate) return text;
    return `${text} (${line.daysLate} ${line.daysLate === 1 ? 'día' : 'días'} tarde)`;
  }
}
