import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCircleAlert,
  lucideCircleCheck,
  lucideGraduationCap,
  lucideIdCard,
  lucideNotebookPen,
  lucideSearchX,
  lucideStar,
  lucideUser,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { REPUTATIONS } from './visitor';
import { VisitorLoans } from './visitor-loans';
import { VisitorService } from './visitor.service';

/**
 * Página de un visitante (`prestamos/visitantes/:id`), con la estructura de la de un libro:
 * el historial de préstamos y, a su lado, los datos.
 */
@Component({
  selector: 'app-visitor-page',
  imports: [
    HlmButtonImports,
    HlmEmptyImports,
    HlmSkeletonImports,
    NgIcon,
    PageHeader,
    VisitorLoans,
  ],
  // El fondo va de borde a borde, como en la página de un libro.
  host: {
    class:
      'flex flex-1 flex-col gap-5 bg-surface -mx-6 -mt-2 -mb-6 px-6 py-5 md:-mx-10 md:-mt-3 md:-mb-10 md:px-10 @4xl/main:min-h-0',
  },
  template: `
    <app-page-header class="[&_h1]:text-xl" [title]="name()" />

    @if (notFound()) {
      <div hlmEmpty class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.notFound" /></div>
          <div hlmEmptyTitle>Visitante no encontrado</div>
          <div hlmEmptyDescription>
            Puede que el enlace esté mal o que el visitante ya no exista.
          </div>
        </div>
      </div>
    } @else if (visitor.error()) {
      <div hlmEmpty role="alert" class="border">
        <div hlmEmptyHeader>
          <div hlmEmptyMedia variant="icon"><ng-icon [svg]="icons.error" /></div>
          <div hlmEmptyTitle>No se pudo cargar el visitante</div>
          <div hlmEmptyDescription>Revisa tu conexión e inténtalo de nuevo.</div>
        </div>
        <div hlmEmptyContent>
          <button hlmBtn type="button" variant="outline" (click)="visitor.reload()">
            Reintentar
          </button>
        </div>
      </div>
    } @else if (visitor.value(); as v) {
      <div [class]="columns">
        <section
          aria-labelledby="loans-heading"
          class="flex min-h-0 flex-col overflow-hidden rounded-md border bg-card"
        >
          <h2 id="loans-heading" [class]="heading">Historial de préstamos</h2>
          <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
          <app-visitor-loans [visitorId]="v.id" />
        </section>

        <section
          aria-labelledby="details-heading"
          class="order-first self-start rounded-md border bg-card @4xl/main:order-none"
        >
          <h2 id="details-heading" [class]="heading">Datos</h2>
          <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
          <dl class="flex flex-col gap-3 px-4 py-3">
            @for (f of fields(); track f.label) {
              <div class="flex min-w-0 items-center gap-2.5">
                <span
                  class="flex size-8 shrink-0 items-center justify-center rounded-full border"
                  aria-hidden="true"
                >
                  <ng-icon [svg]="f.icon" />
                </span>
                <div class="min-w-0 text-sm">
                  <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                  <dd class="break-words">{{ f.value }}</dd>
                </div>
              </div>
            }
          </dl>
        </section>
      </div>
    } @else {
      <div role="status" aria-label="Cargando" [class]="columns">
        <div hlmSkeleton class="h-80 w-full @4xl/main:h-auto"></div>
        <div hlmSkeleton class="order-first h-60 w-full @4xl/main:order-none"></div>
      </div>
    }
  `,
})
export class VisitorPage {
  private readonly service = inject(VisitorService);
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

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Préstamos', link: '/prestamos', icon: lucideNotebookPen },
      { label: 'Visitantes', link: '/prestamos/visitantes', icon: lucideUsers },
      { label: this.name(), icon: lucideUser },
    ]);
  }

  /** En una fila hasta abajo (apilados si no caben); el historial, más ancho. */
  protected readonly columns =
    'grid gap-5 @4xl/main:min-h-0 @4xl/main:flex-1 @4xl/main:grid-cols-[minmax(0,1fr)_20rem]';
  protected readonly heading =
    'flex h-11 shrink-0 items-center px-4 text-sm font-medium text-muted-foreground';
  protected readonly icons = { error: lucideCircleAlert, notFound: lucideSearchX };
}
