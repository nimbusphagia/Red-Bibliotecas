import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowLeft,
  lucideBriefcase,
  lucideClockAlert,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { ROLE_LABEL } from '../../../core/auth/account';
import { Session } from '../../../core/auth/session';
import { StatusBadge, type Status } from '../../../shared/ui/status-badge';
import { LabelText } from '../books/label-text';
import { VisitorItem } from '../visitors/visitor-item';
import { VisitorService } from '../visitors/visitor.service';
import { WorkingLibrary } from '../working-library';
import {
  LOAN_OUTCOMES,
  LOAN_STATUSES,
  loanDate,
  type Loan,
  type LoanLine,
  type LoanOutcome,
} from './loan';
import { LoanService } from './loan.service';

const ON_LOAN: Status = {
  label: 'Prestado',
  description: 'Lo tiene el visitante',
  dot: 'bg-primary',
};

/**
 * Detalles del préstamo elegido en la lista: su estado y fechas, sus ejemplares, como los de la página
 * de un libro, cada uno con su menú para devolverlo, y las tarjetas del visitante y de quien lo prestó.
 */
@Component({
  selector: 'app-loan-detail',
  imports: [
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LabelText,
    NgIcon,
    RouterLink,
    StatusBadge,
    VisitorItem,
  ],
  host: { class: '@container flex flex-col gap-5' },
  template: `
    <button
      hlmBtn
      type="button"
      variant="ghost"
      size="sm"
      class="-ms-2 self-start @4xl/main:hidden"
      (click)="closed.emit()"
    >
      <ng-icon [svg]="icons.back" aria-hidden="true" />
      Volver a la lista
    </button>

    @let l = loan();
    <section aria-labelledby="loan-heading" class="rounded-md border bg-card">
      <header class="flex flex-col gap-2 px-4 py-3">
        <div class="flex min-w-0 items-center gap-3">
          <h2 id="loan-heading" class="me-auto min-w-0 truncate font-medium">
            Préstamo #{{ l.id }}
          </h2>
          <app-status-badge name="Estado" [status]="statuses[l.status]" />
        </div>
        <p class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Prestado el {{ date(l.createdAt) }}</span>
          <span>Vence el {{ date(l.expiresBy) }}</span>
          @if (l.daysLate; as days) {
            <span class="flex items-center gap-1 font-medium text-damaged">
              <ng-icon [svg]="icons.late" class="shrink-0" aria-hidden="true" />
              {{ days }} {{ days === 1 ? 'día' : 'días' }} de retraso
            </span>
          }
        </p>
      </header>
      <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
      <!-- Siempre el alto de 5 ejemplares, el máximo por préstamo. -->
      <div class="min-h-96">
        @if (failed()) {
          <p role="alert" class="px-4 pt-3 text-sm text-destructive">
            No se pudo registrar la devolución. Inténtalo de nuevo.
          </p>
        }
        <ul [class]="list" aria-label="Ejemplares prestados">
          @for (line of l.lines; track line.id) {
            <!-- Los que salieron del inventario, apagados y sin fondo. -->
            @let gone = !!line.outcome && removed.includes(line.outcome);
            <li [class]="row" [class.text-muted-foreground]="gone" [class.bg-muted/10]="!gone">
              <span class="tabular-nums">#{{ line.copyId }}</span>
              <div class="flex min-w-0 flex-col items-start gap-0.5">
                <a
                  class="max-w-full rounded-sm break-words outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  [routerLink]="['/libros', line.bookId]"
                >
                  {{ line.bookTitle ?? 'Libro' }}
                </a>
                <span class="max-w-full truncate text-xs text-muted-foreground" title="Tejuelo">
                  @if (line.label) {
                    <app-label-text [text]="line.label" />
                  } @else {
                    ---
                  }
                </span>
              </div>
              @let status = lineStatus(line);
              <div class="flex flex-col gap-0.5 text-xs text-muted-foreground">
                <span title="Fecha de conclusión">
                  <span class="sr-only">Concluido:</span>
                  {{ line.resolvedAt ? date(line.resolvedAt) : '---' }}
                </span>
                <span class="flex items-center gap-1.5" [hlmTooltip]="status.description ?? null">
                  <span
                    class="size-1.5 shrink-0 rounded-full"
                    [class]="status.dot"
                    aria-hidden="true"
                  ></span>
                  <span class="sr-only">Estado:</span>
                  {{ status.label }}
                </span>
              </div>
              <button
                hlmBtn
                type="button"
                size="icon-sm"
                class="size-7"
                [variant]="line.resolvedAt ? 'outline' : 'default'"
                [class]="line.resolvedAt ? '' : returnButton"
                [disabled]="!!line.resolvedAt || returning()"
                [attr.aria-label]="'Devolver el ejemplar ' + line.copyId"
                hlmTooltip="Devolver"
                [hlmDropdownMenuTrigger]="outcomeMenu"
                align="end"
              >
                <ng-icon [svg]="icons.return" />
              </button>
              <ng-template #outcomeMenu>
                <div hlmDropdownMenu class="min-w-44">
                  @for (o of returned; track o) {
                    <button hlmDropdownMenuItem type="button" (triggered)="resolve(line, o)">
                      {{ outcomes[o].label }}
                    </button>
                  }
                  @if (librarian()) {
                    <hlm-dropdown-menu-separator />
                    @for (o of removed; track o) {
                      <button
                        hlmDropdownMenuItem
                        type="button"
                        variant="destructive"
                        (triggered)="resolve(line, o)"
                      >
                        {{ outcomes[o].label }}
                      </button>
                    }
                  }
                </div>
              </ng-template>
            </li>
          }
        </ul>
      </div>
    </section>

    <div class="grid gap-5 @lg:grid-cols-2">
      <section class="flex min-w-0 flex-col gap-2" aria-labelledby="loaned-to-heading">
        <h3 id="loaned-to-heading" [class]="cardHeading">Prestado a</h3>
        @if (visitor.error()) {
          <div role="alert" class="flex items-center gap-3 text-sm text-muted-foreground">
            No se pudo cargar el visitante
            <button hlmBtn type="button" variant="outline" size="sm" (click)="visitor.reload()">
              Reintentar
            </button>
          </div>
        } @else if (visitor.value(); as v) {
          <app-visitor-item [visitor]="v" [filterable]="false" />
        } @else {
          <div hlmSkeleton role="status" aria-label="Cargando visitante" class="h-20 w-full"></div>
        }
      </section>

      <!-- Sin el fondo de la del visitante y con borde discontinuo, para distinguirlas. -->
      <section class="flex min-w-0 flex-col gap-2" aria-labelledby="loaned-by-heading">
        <h3 id="loaned-by-heading" [class]="cardHeading">Prestado por</h3>
        <div
          class="flex flex-1 flex-col gap-3 rounded-sm border border-dashed border-foreground/25 p-4"
        >
          <p class="truncate text-sm font-medium" [title]="l.loanedByName">{{ l.loanedByName }}</p>
          <p class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ng-icon [svg]="icons.staff" class="shrink-0" aria-hidden="true" />
            <span class="sr-only">Rol:</span>
            {{ roles[l.loanedByRole] }}
          </p>
        </div>
      </section>
    </div>
  `,
})
export class LoanDetail {
  private readonly service = inject(LoanService);
  private readonly visitors = inject(VisitorService);
  private readonly library = inject(WorkingLibrary);
  private readonly session = inject(Session);

  readonly loan = input.required<Loan>();
  /** El préstamo como queda tras una devolución. */
  readonly changed = output<Loan>();
  /** Volver a la lista, cuando no caben los dos. */
  readonly closed = output<void>();

  private readonly loanId = computed(() => this.loan().id);
  /** Aparte, para no volver a pedirlo si solo cambia el préstamo. */
  private readonly visitorId = computed(() => this.loan().visitorId);
  protected readonly visitor = resource({
    params: () => this.visitorId(),
    loader: ({ params }) => this.visitors.detail(params),
  });

  protected readonly returning = signal(false);
  /** Si falló la última devolución; es de este préstamo, no del siguiente. */
  protected readonly failed = linkedSignal({ source: this.loanId, computation: () => false });

  /** Lo que se puede hacer con un ejemplar prestado. */
  protected readonly outcomes = { ...LOAN_OUTCOMES, DISCARDED: { label: 'Descartar' } };
  protected readonly returned: LoanOutcome[] = ['RETURNED', 'RETURNED_DAMAGED'];
  /** Lo sacan del inventario: SpringLMS solo se lo permite al bibliotecario. */
  protected readonly removed: LoanOutcome[] = ['LOST', 'DISCARDED'];
  protected readonly librarian = computed(() => this.session.account()?.role === 'LIBRARIAN');

  protected readonly statuses = LOAN_STATUSES;
  protected readonly roles = { ...ROLE_LABEL, STAFF: 'Auxiliar' };
  protected readonly date = loanDate;
  protected readonly icons = {
    back: lucideArrowLeft,
    return: lucideArrowDown,
    staff: lucideBriefcase,
    late: lucideClockAlert,
  };

  /**
   * Como la lista de ejemplares de un libro, con el tejuelo bajo el título y el estado bajo la fecha.
   * La columna del estado tiene ancho fijo si cabe, para que no se pegue al botón.
   */
  protected readonly list =
    'grid grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-x-3 gap-y-2 p-3 @lg:grid-cols-[auto_minmax(0,1fr)_9rem_auto] @lg:gap-x-6 @2xl:grid-cols-[auto_minmax(0,1fr)_11rem_auto]';
  protected readonly row =
    'col-span-full grid grid-cols-subgrid items-center rounded-md border px-3 py-2 text-sm';
  /** Como en los ejemplares de un libro. */
  protected readonly returnButton =
    '[--primary:white] [--primary-foreground:black] dark:[--primary:var(--foreground)]';

  protected readonly cardHeading = 'text-xs font-medium text-muted-foreground';

  protected lineStatus(line: LoanLine): Status {
    return line.outcome ? LOAN_OUTCOMES[line.outcome] : ON_LOAN;
  }

  protected async resolve(line: LoanLine, outcome: LoanOutcome) {
    const library = this.library.current();
    if (!library) return;
    const loan = this.loan();
    this.failed.set(false);
    this.returning.set(true);
    try {
      const { status, lines } = await this.service.resolveLine(loan.id, line.id, outcome, library);
      this.changed.emit({ ...loan, status, lines });
      // La devolución puede cambiar su reputación.
      this.visitor.reload();
    } catch {
      if (loan.id === this.loanId()) this.failed.set(true);
      // Puede que ya lo hubiera devuelto otra persona.
      const now = await this.service.progress(loan.id, library).catch(() => null);
      if (now) this.changed.emit({ ...loan, status: now.status, lines: now.lines });
    } finally {
      this.returning.set(false);
    }
  }
}
