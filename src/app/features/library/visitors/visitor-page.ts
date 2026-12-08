import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBookCheck,
  lucideCircleDashed,
  lucideBookDashed,
  lucideBookX,
  lucideCircleCheck,
  lucideClockAlert,
  lucideGraduationCap,
  lucideIdCard,
  lucideNotebookPen,
  lucidePencil,
  lucideSearchX,
  lucideStar,
  lucideUser,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { hue } from '../../../shared/ui/hues';
import { EmptyState, ErrorState } from '../../../shared/ui/empty-state';
import { type Crumb, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { StatList, type Stat } from '../../../shared/ui/stat-list';
import { StatusBadge } from '../../../shared/ui/status-badge';
import type { LoanStatus } from '../loans/loan';
import { LoanService } from '../loans/loan.service';
import { REPUTATIONS, type Visitor, type VisitorHistory } from './visitor';
import { VisitorDialog, type VisitorDialogData } from './visitor-dialog';
import { VisitorLoans } from './visitor-loans';
import { VisitorService } from './visitor.service';
import { WorkingLibrary } from '../working-library';

/**
 * Página de un visitante (`prestamos/visitantes/:id`), con la estructura de la de un libro:
 * los detalles (con su botón de editar) y lo de los últimos 12 meses, en dos tarjetas, y a su
 * izquierda (debajo, si no caben), el historial de préstamos.
 */
@Component({
  selector: 'app-visitor-page',
  imports: [
    EmptyState,
    ErrorState,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    NgIcon,
    PageHeader,
    StatList,
    StatusBadge,
    VisitorLoans,
  ],
  // El fondo va de borde a borde, como en la página de un libro.
  host: {
    class:
      'flex flex-1 flex-col gap-5 bg-surface -mx-6 -mt-2 -mb-6 px-6 py-5 md:-mx-10 md:-mt-3 md:-mb-10 md:px-10 @4xl/main:min-h-0',
  },
  template: `
    <app-page-header class="[&_h1]:text-xl" [title]="name()">
      @if (reputation(); as r) {
        <app-status-badge pageTitleAddon name="Reputación" [status]="reputations[r]" />
      }
      <!-- Sus préstamos en la biblioteca, como las cifras de la lista; si fallan, no se muestran. -->
      @if (!notFound() && !loanCounts.error()) {
        <app-stat-list
          label="Préstamos en la biblioteca"
          [stats]="loanStats"
          [values]="loanCounts.value()"
        />
      }
    </app-page-header>

    @if (notFound()) {
      <app-empty-state
        title="Visitante no encontrado"
        description="Puede que el enlace esté mal o que el visitante ya no exista."
        [icon]="icons.notFound"
      />
    } @else if (visitor.error()) {
      <app-error-state title="No se pudo cargar el visitante" (retry)="visitor.reload()" />
    } @else if (visitor.value(); as v) {
      <div [class]="columns">
        <!-- Como las tarjetas de un préstamo nuevo: borde discontinuo y un icono de color por dato. -->
        <!-- En fila, cada una del alto de lo que tiene; si no caben, con su propio scroll. -->
        <div class="flex min-w-0 flex-col gap-5 @4xl/main:min-h-0">
          <section aria-labelledby="details-heading" [class]="card">
            <header class="flex h-11 shrink-0 items-center px-4">
              <h2 id="details-heading" class="text-sm font-medium text-muted-foreground">
                Detalles
              </h2>
              <button
                hlmBtn
                type="button"
                variant="ghost"
                size="icon-sm"
                class="ms-auto -me-1.5 size-7"
                aria-label="Editar visitante"
                hlmTooltip="Editar"
                (click)="edit(v)"
              >
                <ng-icon [svg]="icons.edit" />
              </button>
            </header>
            <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
            <dl [class]="fieldList">
              @for (f of fields(); track f.label; let i = $index) {
                <div [class]="field">
                  <span [class]="fieldIcon(hue(i))" aria-hidden="true"
                    ><ng-icon [svg]="f.icon"
                  /></span>
                  <div class="min-w-0 text-sm">
                    <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                    <dd class="truncate">{{ f.value }}</dd>
                  </div>
                </div>
              }
            </dl>
          </section>

          @if (history(); as h) {
            <section aria-labelledby="history-heading" [class]="card">
              <h2
                id="history-heading"
                [class]="heading"
                hlmTooltip="Ejemplares en esta biblioteca, los que cuentan para la reputación"
              >
                Últimos 12 meses
              </h2>
              <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
              <dl [class]="fieldList">
                @for (s of historyStats; track s.key; let i = $index) {
                  <div [class]="field" [hlmTooltip]="s.description">
                    <!-- En ceros, apagado; si no, de su color (o de la paleta, sin uno propio). -->
                    <span
                      [class]="fieldIcon(h[s.key] ? (s.tone ?? hue(fields().length + i)) : '')"
                      aria-hidden="true"
                      ><ng-icon [svg]="s.icon"
                    /></span>
                    <div class="min-w-0 text-sm">
                      <dt class="text-xs text-muted-foreground">{{ s.label }}</dt>
                      <dd class="tabular-nums" [class.text-muted-foreground]="!h[s.key]">
                        {{ h[s.key].toLocaleString('es') }}
                      </dd>
                    </div>
                  </div>
                }
              </dl>
            </section>
          }
        </div>

        <section
          aria-labelledby="loans-heading"
          class="flex min-h-0 flex-col overflow-hidden rounded-md border bg-card @4xl/main:order-first"
        >
          <h2 id="loans-heading" [class]="heading">Historial de préstamos</h2>
          <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
          <app-visitor-loans [visitorId]="v.id" [from]="from()" />
        </section>
      </div>
    } @else {
      <div role="status" aria-label="Cargando" [class]="columns">
        <div hlmSkeleton class="h-60 w-full @4xl/main:h-auto"></div>
        <div hlmSkeleton class="h-80 w-full @4xl/main:order-first @4xl/main:h-auto"></div>
      </div>
    }
  `,
})
export class VisitorPage {
  private readonly service = inject(VisitorService);
  private readonly dialog = inject(HlmDialogService);
  private readonly loans = inject(LoanService);
  private readonly library = inject(WorkingLibrary);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);

  /** `undefined` si el id de la URL no es válido: así no se pide nada. */
  private readonly id = computed(() => {
    const id = Number(this.params()?.get('id'));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  });
  protected readonly visitor = resource({
    params: () => this.id(),
    loader: ({ params }) => this.service.detail(params),
  });
  protected readonly notFound = computed(() => {
    const error = this.visitor.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });
  protected readonly reputation = computed(() =>
    this.visitor.hasValue() ? this.visitor.value().reputation : undefined,
  );
  protected readonly reputations = REPUTATIONS;

  /** Cuántos préstamos tiene en la biblioteca de trabajo, de cada estado y en total. */
  protected readonly loanCounts = resource({
    params: () => {
      const library = this.library.current();
      const visitorId = this.id();
      return library && visitorId ? { library, visitorId } : undefined;
    },
    loader: async ({ params }) => {
      const count = (status: LoanStatus[]) => this.loans.count({ ...params, status });
      const [total, open, overdue, closed] = await Promise.all([
        count([]),
        count(['OPEN']),
        count(['OVERDUE']),
        count(['CLOSED']),
      ]);
      return { total, open, overdue, closed };
    },
  });
  /** Como las de la lista de préstamos, más el total; aquí los vencidos no cuentan como en curso. */
  protected readonly loanStats: Stat<'total' | 'open' | 'overdue' | 'closed'>[] = [
    { key: 'closed', label: 'Cerrados', icon: lucideCircleCheck },
    { key: 'overdue', label: 'Vencidos', icon: lucideClockAlert },
    { key: 'open', label: 'En curso', icon: lucideCircleDashed },
    { key: 'total', label: 'Total', icon: lucideNotebookPen },
  ];

  /** Con error, `value()` lanza. */
  protected readonly name = computed(() =>
    this.visitor.hasValue() ? this.visitor.value().name : 'Visitante',
  );

  protected readonly fields = computed(() => {
    if (!this.visitor.hasValue()) return [];
    const v = this.visitor.value();
    return [
      { label: 'Rol', value: v.role.label, icon: lucideIdCard },
      ...(v.grade ? [{ label: 'Grado', value: v.grade.label, icon: lucideGraduationCap }] : []),
      { label: 'Estado', value: v.active ? 'Activo' : 'Inactivo', icon: lucideCircleCheck },
      { label: 'Reputación', value: REPUTATIONS[v.reputation].label, icon: lucideStar },
    ];
  });

  /** Lo de la biblioteca de trabajo; sin nada en ella, ceros. Sin biblioteca (aún cargando), nada. */
  protected readonly history = computed((): VisitorHistory | undefined => {
    const library = this.library.current();
    if (!library || !this.visitor.hasValue()) return undefined;
    return (
      this.visitor.value().history.get(library.id) ?? { resolved: 0, late: 0, damaged: 0, lost: 0 }
    );
  });
  protected readonly historyStats: {
    key: keyof VisitorHistory;
    label: string;
    description: string;
    icon: string;
    tone?: string;
  }[] = [
    {
      key: 'resolved',
      label: 'Concluidos',
      description: 'Devueltos, perdidos o descartados',
      icon: lucideBookCheck,
    },
    {
      key: 'late',
      label: 'Devueltos tarde',
      description: 'Pasados los días de gracia de su rol, o perdidos y luego recuperados',
      icon: lucideClockAlert,
      tone: 'border-outdated/40 bg-outdated/15 text-outdated',
    },
    {
      key: 'damaged',
      label: 'Con daños',
      description: 'Devueltos con daños o descartados',
      icon: lucideBookDashed,
      tone: 'border-outdated/40 bg-outdated/15 text-outdated',
    },
    {
      key: 'lost',
      label: 'Perdidos',
      description: 'Perdidos y no recuperados',
      icon: lucideBookX,
      tone: 'border-damaged/40 bg-damaged/15 text-damaged',
    },
  ];

  /** Las migas que la página de un libro de su historial pone delante: vuelven aquí. */
  protected readonly from = computed((): Crumb[] => [
    { label: 'Préstamos', link: '/prestamos', icon: lucideNotebookPen },
    { label: 'Visitantes', link: '/prestamos/visitantes', icon: lucideUsers },
    { label: this.name(), link: `/prestamos/visitantes/${this.id()}`, icon: lucideUser },
  ]);

  constructor() {
    setBreadcrumbs(() => [...this.from().slice(0, -1), { label: this.name(), icon: lucideUser }]);
  }

  /** En una fila hasta abajo (apilados si no caben), el historial a la izquierda, más ancho; los datos, a la derecha. */
  protected readonly columns =
    'grid gap-5 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:grid-cols-[minmax(0,1fr)_20rem]';
  protected readonly card =
    '@container flex flex-col rounded-sm border border-dashed border-foreground/25 @4xl/main:min-h-0 @4xl/main:overflow-y-auto';
  protected readonly heading =
    'flex h-11 shrink-0 items-center px-4 text-sm font-medium text-muted-foreground';
  protected readonly fieldList = 'grid gap-x-6 px-4 pt-3 @lg:grid-cols-2';
  protected readonly field = 'mb-3 flex min-w-0 items-center gap-2.5';
  /** El icono de cada dato, con `tone` (borde, fondo y texto); sin él, apagado. */
  protected readonly fieldIcon = (tone: string) =>
    `flex size-8 shrink-0 items-center justify-center rounded-full border ${tone || 'text-muted-foreground'}`;
  protected readonly hue = hue;
  protected readonly icons = { notFound: lucideSearchX, edit: lucidePencil };

  /** Nombre, rol y grado, en un diálogo; si se guardó, lo vuelve a pedir. */
  protected edit(visitor: Visitor) {
    this.dialog
      .open(VisitorDialog, {
        closeLabel: 'Cerrar',
        context: { visitor } satisfies VisitorDialogData,
      })
      .closed$.subscribe((saved) => {
        if (saved) this.visitor.reload();
      });
  }
}
