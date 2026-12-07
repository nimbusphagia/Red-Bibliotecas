import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowUpRight } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { RetryAlert } from '../../../shared/ui/retry-alert';

/** Una cifra de una sección: con `tone` (borde, fondo y texto) se colorea si no es cero. */
export interface HomeStat {
  label: string;
  icon: string;
  value: number;
  tone: string;
  description?: string;
}

/**
 * Sección de cifras del inicio, como la de los últimos 12 meses de un visitante: borde
 * discontinuo y, por cifra, un icono de color (apagado en cero). Sin `stats`, cargando. Si la
 * estiran (junto a una tarjeta más alta), las filas de cifras se reparten el alto por igual.
 */
@Component({
  selector: 'app-home-stats',
  imports: [
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    NgIcon,
    RetryAlert,
    RouterLink,
  ],
  // `title` es un input; sin esto queda también como atributo y sale de tooltip.
  host: {
    class: 'flex min-w-0 flex-col rounded-sm border border-dashed border-foreground/25',
    '[attr.title]': 'null',
  },
  template: `
    <header class="flex h-11 shrink-0 items-center px-4">
      <h2 class="text-sm font-medium text-muted-foreground">{{ title() }}</h2>
      <a
        hlmBtn
        variant="ghost"
        size="icon-sm"
        class="ms-auto -me-1.5 size-7"
        [routerLink]="link()"
        [attr.aria-label]="'Ir a ' + title()"
        [hlmTooltip]="title()"
      >
        <ng-icon [svg]="arrow" />
      </a>
    </header>
    <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
    @if (error()) {
      <app-retry-alert class="px-4 py-3" message="No se pudieron contar" (retry)="retry.emit()" />
    } @else if (stats(); as stats) {
      <dl class="grid flex-1 grid-cols-2 content-evenly gap-x-4 gap-y-3 px-4 py-3">
        @for (s of stats; track s.label) {
          <div class="flex min-w-0 items-center gap-2.5" [hlmTooltip]="s.description ?? ''">
            <span
              class="flex size-8 shrink-0 items-center justify-center rounded-full border"
              [class]="s.value ? s.tone : 'text-muted-foreground'"
              aria-hidden="true"
              ><ng-icon [svg]="s.icon"
            /></span>
            <div class="min-w-0 text-sm">
              <dt class="truncate text-xs text-muted-foreground">{{ s.label }}</dt>
              <dd class="tabular-nums" [class.text-muted-foreground]="!s.value">
                {{ s.value.toLocaleString('es') }}
              </dd>
            </div>
          </div>
        }
      </dl>
    } @else {
      <div
        role="status"
        aria-label="Cargando"
        class="grid flex-1 grid-cols-2 content-evenly gap-x-4 gap-y-3 px-4 py-3"
      >
        @for (i of placeholders(); track i) {
          <div class="flex items-center gap-2.5">
            <div hlmSkeleton class="size-8 shrink-0 rounded-full"></div>
            <div class="flex flex-1 flex-col gap-1.5">
              <div hlmSkeleton class="h-3 w-3/4"></div>
              <div hlmSkeleton class="h-4 w-10"></div>
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class HomeStats {
  readonly title = input.required<string>();
  readonly link = input.required<string>();
  readonly stats = input<HomeStat[]>();
  readonly error = input(false);
  /** Cuántas cifras tendrá, para los esqueletos mientras carga. */
  readonly size = input(2);
  readonly retry = output<void>();

  protected readonly placeholders = computed(() =>
    Array.from({ length: this.size() }, (_, i) => i),
  );
  protected readonly arrow = lucideArrowUpRight;
}
