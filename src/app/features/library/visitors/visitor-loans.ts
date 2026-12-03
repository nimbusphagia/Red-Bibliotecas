import { Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { pagedList } from '../../../shared/utils/paged-list';
import { WorkingLibrary } from '../working-library';
import type { LoanLine, LoanOutcome, LoanStatus } from './visitor';
import { VisitorService } from './visitor.service';

const STATUS: Record<LoanStatus, { label: string; border?: string; dot?: string }> = {
  OPEN: { label: 'En curso', dot: 'bg-primary' },
  OVERDUE: { label: 'Vencido', border: 'border-damaged/50', dot: 'bg-damaged' },
  CLOSED: { label: 'Cerrado' },
};

const OUTCOMES: Record<LoanOutcome, string> = {
  RETURNED: 'Devuelto',
  RETURNED_DAMAGED: 'Devuelto con daños',
  LOST: 'Perdido',
  DISCARDED: 'Descartado',
};

const DATE = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Historial de préstamos de un visitante en la biblioteca de trabajo, en su página:
 * una tarjeta por préstamo con sus fechas, su estado y qué pasó con cada libro.
 */
@Component({
  selector: 'app-visitor-loans',
  imports: [HlmBadgeImports, HlmButtonImports, HlmSkeletonImports, RouterLink],
  // Apilado, la página crece; en fila, hace scroll en el alto que deja la página.
  host: { class: 'block @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:overflow-y-auto' },
  template: `
    @if (loans.error()) {
      <div role="alert" class="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground">
        No se pudieron cargar los préstamos
        <button hlmBtn type="button" variant="outline" size="sm" (click)="loans.reload()">
          Reintentar
        </button>
      </div>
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
          @let status = statuses[loan.status];
          <li class="flex flex-col gap-2 rounded-md border bg-muted/40 px-3 py-2.5 text-sm">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>Prestado el {{ date(loan.createdAt) }}</span>
              <span>Vence el {{ date(loan.expiresBy) }}</span>
              <span
                hlmBadge
                variant="outline"
                [class]="'ms-auto gap-1.5 text-muted-foreground ' + (status.border ?? '')"
              >
                @if (status.dot) {
                  <span
                    class="size-1.5 shrink-0 rounded-full"
                    [class]="status.dot"
                    aria-hidden="true"
                  ></span>
                }
                {{ status.label }}
              </span>
            </div>
            <ul class="flex flex-col gap-1">
              @for (line of loan.lines; track line.id) {
                <li class="flex items-baseline justify-between gap-4">
                  <a
                    class="min-w-0 truncate rounded-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    [routerLink]="['/libros', line.bookId]"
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
  private readonly service = inject(VisitorService);
  private readonly library = inject(WorkingLibrary);

  readonly visitorId = input.required<number>();

  private readonly end = viewChild<ElementRef<HTMLElement>>('end');
  protected readonly loans = pagedList({
    // Sin biblioteca (aún cargando) no se pide nada.
    criteria: () => {
      const library = this.library.current();
      return library && { visitorId: this.visitorId(), library };
    },
    load: (params) => this.service.loans(params),
    end: this.end,
  });
  protected readonly loading = computed(
    () => !this.loans.loaded() && (this.loans.isLoading() || this.library.libraries.isLoading()),
  );

  protected readonly statuses = STATUS;

  protected date(iso: string): string {
    return DATE.format(new Date(iso));
  }

  /** Qué pasó con el ejemplar, cuándo y con cuánto retraso. */
  protected outcome(line: LoanLine): string {
    if (!line.outcome || !line.resolvedAt) return 'Sin devolver';
    const text = `${OUTCOMES[line.outcome]} el ${this.date(line.resolvedAt)}`;
    if (!line.daysLate) return text;
    return `${text} (${line.daysLate} ${line.daysLate === 1 ? 'día' : 'días'} tarde)`;
  }
}
