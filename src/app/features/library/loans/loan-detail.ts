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
import { lucideArrowDown, lucideArrowLeft } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { StatusBadge, type Status } from '../../../shared/ui/status-badge';
import { LabelText } from '../books/label-text';
import { BookService } from '../books/book.service';
import { VisitorItem } from '../visitors/visitor-item';
import { VisitorService } from '../visitors/visitor.service';
import { WorkingLibrary } from '../working-library';
import { LOAN_OUTCOMES, LOAN_STATUSES, loanDate, type LoanLine, type LoanListItem } from './loan';
import { LoanService } from './loan.service';

const ON_LOAN: Status = { label: 'Prestado', dot: 'bg-primary' };

/**
 * Detalles del préstamo elegido en la lista: su estado y fechas, sus ejemplares, como los de la página
 * de un libro, cada uno con su botón de devolver, y la tarjeta del visitante.
 */
@Component({
  selector: 'app-loan-detail',
  imports: [
    HlmButtonImports,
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
        </p>
      </header>
      <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
      <!-- Siempre el alto de 5 ejemplares, el máximo por préstamo. -->
      <div class="min-h-96">
        @if (failed()) {
          <p role="alert" class="px-4 pt-3 text-sm text-destructive">
            No se pudo devolver el ejemplar. Inténtalo de nuevo.
          </p>
        }
        @if (detail.error()) {
          <div role="alert" class="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground">
            No se pudieron cargar los ejemplares
            <button hlmBtn type="button" variant="outline" size="sm" (click)="detail.reload()">
              Reintentar
            </button>
          </div>
        } @else if (detail.value(); as lines) {
          <ul [class]="list" aria-label="Ejemplares prestados">
            @for (line of lines; track line.id) {
              <li [class]="row">
                <span class="tabular-nums">#{{ line.copyId }}</span>
                <div class="flex min-w-0 flex-col items-start gap-0.5">
                  <a
                    class="max-w-full truncate rounded-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    [title]="line.bookTitle ?? 'Libro'"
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
                <div class="flex flex-col-reverse gap-2 @lg:contents">
                  <span
                    class="text-center text-xs text-muted-foreground @lg:me-4 @lg:text-start @2xl:me-8"
                    title="Fecha de devolución"
                  >
                    <span class="sr-only">Devuelto:</span>
                    {{ returnedOn(line) }}
                  </span>
                  <!-- Todos del mismo ancho, para que queden alineados. -->
                  <app-status-badge
                    class="[&>span]:w-full"
                    name="Estado"
                    [status]="lineStatus(line)"
                  />
                </div>
                <button
                  hlmBtn
                  type="button"
                  size="icon-sm"
                  class="size-7"
                  [variant]="line.resolvedAt ? 'outline' : 'default'"
                  [class]="line.resolvedAt ? '' : returnButton"
                  [disabled]="!!line.resolvedAt || returning() || detail.isLoading()"
                  [attr.aria-label]="'Devolver el ejemplar ' + line.copyId"
                  hlmTooltip="Devolver"
                  (click)="giveBack(line)"
                >
                  <ng-icon [svg]="icons.return" />
                </button>
              </li>
            }
          </ul>
        } @else {
          <div role="status" aria-label="Cargando ejemplares" class="flex flex-col gap-2 p-3">
            @for (i of placeholders(); track i) {
              <div hlmSkeleton class="h-14 w-full"></div>
            }
          </div>
        }
      </div>
    </section>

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
  `,
})
export class LoanDetail {
  private readonly service = inject(LoanService);
  private readonly books = inject(BookService);
  private readonly visitors = inject(VisitorService);
  private readonly library = inject(WorkingLibrary);

  readonly loan = input.required<LoanListItem>();
  /** El préstamo como queda en la lista tras una devolución. */
  readonly changed = output<LoanListItem>();
  /** Volver a la lista, cuando no caben los dos. */
  readonly closed = output<void>();

  /** Aparte, para no volver a pedirlo si solo cambian los datos de la lista. */
  private readonly loanId = computed(() => this.loan().id);
  /** Los ejemplares, con su tejuelo: SpringLMS no lo da en el préstamo. */
  protected readonly detail = resource({
    params: () => {
      const library = this.library.current();
      return library && { library, id: this.loanId() };
    },
    loader: async ({ params: { library, id } }) => {
      const { lines } = await this.service.detail(id, library);
      return Promise.all(
        lines.map(async (line) => ({
          ...line,
          // Sin tejuelo (p. ej. si ya no está en la biblioteca) se ve igual el préstamo.
          label: await this.books.copyLabel(line.copyId, library).catch(() => null),
        })),
      );
    },
  });

  private readonly visitorId = computed(() => this.loan().visitorId);
  protected readonly visitor = resource({
    params: () => this.visitorId(),
    loader: ({ params }) => this.visitors.detail(params),
  });

  protected readonly returning = signal(false);
  /** Si falló la última devolución; es de este préstamo, no del siguiente. */
  protected readonly failed = linkedSignal({ source: this.loanId, computation: () => false });

  protected readonly statuses = LOAN_STATUSES;
  protected readonly date = loanDate;
  protected readonly icons = { back: lucideArrowLeft, return: lucideArrowDown };

  /**
   * Como la lista de ejemplares de un libro, con el tejuelo bajo el título. Si no
   * hay ancho, la fecha de devolución va bajo el estado en vez de en su columna.
   */
  protected readonly list =
    'grid grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-x-3 gap-y-2 p-3 @lg:grid-cols-[auto_minmax(0,1fr)_repeat(3,auto)] @lg:gap-x-6';
  protected readonly row =
    'col-span-full grid grid-cols-subgrid items-center rounded-md border bg-muted/40 px-3 py-2 text-sm';
  /** Como en los ejemplares de un libro. */
  protected readonly returnButton =
    '[--primary:white] [--primary-foreground:black] dark:[--primary:var(--foreground)]';

  protected readonly placeholders = computed(() =>
    Array.from({ length: Math.min(this.loan().lineCount, 5) }, (_, i) => i),
  );

  protected lineStatus(line: LoanLine): Status {
    return line.outcome ? { label: LOAN_OUTCOMES[line.outcome] } : ON_LOAN;
  }

  /** Los perdidos o descartados también se cierran, pero no se devolvieron. */
  protected returnedOn({ outcome, resolvedAt }: LoanLine): string {
    const returned = outcome === 'RETURNED' || outcome === 'RETURNED_DAMAGED';
    return returned && resolvedAt ? loanDate(resolvedAt) : '---';
  }

  protected async giveBack(line: LoanLine) {
    const library = this.library.current();
    if (!library) return;
    const loan = this.loan();
    this.failed.set(false);
    this.returning.set(true);
    try {
      const { status, lines } = await this.service.returnLine(loan.id, line.id, library);
      const openLineCount = lines.filter((l) => !l.resolvedAt).length;
      this.changed.emit({ ...loan, status, openLineCount });
      // La devolución puede cambiar su reputación.
      this.visitor.reload();
    } catch {
      if (loan.id === this.loanId()) this.failed.set(true);
    } finally {
      this.returning.set(false);
      // También si falló: puede que ya lo hubiera devuelto otra persona.
      this.detail.reload();
    }
  }
}
