import { Component, computed, inject, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import type { Loan, LoanStatus } from '../loans/loan';
import { LoanItem } from '../loans/loan-item';
import { LoanService } from '../loans/loan.service';
import { WorkingLibrary } from '../working-library';
import { HomeCard } from './home-card';

/** Los vencidos también siguen en curso. */
const PENDING: LoanStatus[] = ['OPEN', 'OVERDUE'];

/** Tres filas: seis en dos columnas, tres en una. Los demás, en la página de préstamos. */
const SHOWN = 6;
const SHOWN_NARROW = 3;

/**
 * En dos columnas si hay ancho y con el alto exacto de tres filas (78px: 32 de relleno, 2 de
 * borde y 20 + 8 + 16 de las dos líneas) con sus huecos y el relleno, sin scroll. En una columna,
 * desde el cuarto se ocultan.
 */
const LIST =
  'grid content-start gap-4 p-4 @3xl/main:grid-cols-2 h-[calc(3*78px+2*16px+2*16px)] overflow-hidden @max-3xl/main:[&>*:nth-child(n+4)]:hidden';

/**
 * Los últimos préstamos sin devolver del todo, en el inicio, con las tarjetas de la página de
 * préstamos. Cada uno lleva al préstamo, en esa página.
 */
@Component({
  selector: 'app-pending-loans',
  imports: [HlmSkeletonImports, HomeCard, LoanItem, RetryAlert, RouterLink],
  host: { class: 'contents' },
  template: `
    <app-home-card
      title="Préstamos pendientes"
      link="/prestamos"
      linkLabel="Préstamos"
      [count]="loans.value()?.total"
    >
      @if (loans.error()) {
        <app-retry-alert
          class="px-4 py-3"
          message="No se pudieron cargar los préstamos"
          (retry)="loans.reload()"
        />
      } @else if (!loans.hasValue()) {
        <!-- Como las tarjetas de la página de préstamos mientras cargan. -->
        <div role="status" aria-label="Cargando préstamos" [class]="list">
          @for (i of placeholders; track i) {
            <div class="flex flex-col gap-2 rounded-sm border bg-card px-4 py-4">
              <div class="flex h-5 items-center">
                <div hlmSkeleton class="h-4 w-2/5"></div>
              </div>
              <div class="flex h-4 items-center gap-4">
                <div hlmSkeleton class="h-3 w-24"></div>
                <div hlmSkeleton class="h-3 w-28"></div>
              </div>
            </div>
          }
        </div>
      } @else {
        <ul
          class="transition-opacity"
          [class]="list"
          [class.opacity-50]="loans.isLoading()"
          [attr.aria-busy]="loans.isLoading()"
        >
          @for (loan of loans.value().items; track loan.id) {
            <li>
              <app-loan-item [compact]="true" [loan]="loan" (picked)="open(loan)" />
            </li>
          } @empty {
            <li class="col-span-full px-1 text-sm text-muted-foreground">
              No hay préstamos pendientes.
            </li>
          }
        </ul>
        @if (more(); as more) {
          <a
            routerLink="/prestamos"
            class="mx-4 mb-4 block rounded-sm text-sm text-muted-foreground focus-ring hover:text-foreground hover:underline"
            [class]="more.class"
          >
            Ver los {{ more.total.toLocaleString('es') }} préstamos pendientes
          </a>
        }
      }
    </app-home-card>
  `,
})
export class PendingLoans {
  private readonly service = inject(LoanService);
  private readonly library = inject(WorkingLibrary);
  private readonly router = inject(Router);

  protected readonly loans = resource({
    params: () => {
      const library = this.library.current();
      return library && { library, status: PENDING };
    },
    loader: ({ params }) => this.service.list({ ...params, limit: SHOWN, offset: 0 }),
  });

  /**
   * El enlace a los que no caben: con más de seis, siempre; con cuatro a seis, solo en una columna,
   * donde se ven tres.
   */
  protected readonly more = computed(() => {
    const total = this.loans.value()?.total ?? 0;
    if (total > SHOWN) return { total, class: '' };
    if (total > SHOWN_NARROW) return { total, class: '@3xl/main:hidden' };
    return undefined;
  });

  protected readonly list = LIST;
  protected readonly placeholders = [1, 2, 3, 4, 5, 6];

  /** Al préstamo, en la página de préstamos, buscado por su visitante. */
  protected open(loan: Loan) {
    void this.router.navigate(['/prestamos'], {
      queryParams: { prestamo: loan.id },
      state: { search: loan.visitorName },
    });
  }
}
