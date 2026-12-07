import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowUpRight } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

/**
 * Tarjeta del inicio, con borde normal (no el discontinuo de las cifras): título (con icono y
 * cifra, opcionales), lo que se proyecte junto a él (`cardAddon`, p. ej. filtros, o `cardAside`,
 * a la derecha), el enlace a su página y, bajo una raya, el contenido, con su propio scroll si
 * la tarjeta tiene el alto limitado.
 */
@Component({
  selector: 'app-home-card',
  imports: [HlmButtonImports, HlmTooltipImports, NgIcon, RouterLink],
  // `title` es un input; sin esto queda también como atributo y sale de tooltip.
  host: {
    class:
      'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-sm border',
    '[attr.title]': 'null',
  },
  template: `
    <header class="flex min-h-11 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-1.5">
      <h2 class="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        @if (icon(); as icon) {
          <ng-icon [svg]="icon" class="shrink-0" aria-hidden="true" />
        }
        {{ title() }}
        @if (count() !== undefined) {
          <span class="tabular-nums">{{ count()!.toLocaleString('es') }}</span>
        }
      </h2>
      <ng-content select="[cardAddon]" />
      <div class="ms-auto flex items-center gap-3">
        <ng-content select="[cardAside]" />
        @if (link(); as link) {
          <a
            hlmBtn
            variant="ghost"
            size="icon-sm"
            class="-me-1.5 size-7"
            [routerLink]="link"
            [attr.aria-label]="'Ir a ' + linkLabel()"
            [hlmTooltip]="linkLabel()"
          >
            <ng-icon [svg]="arrow" />
          </a>
        }
      </div>
    </header>
    <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <ng-content />
    </div>
  `,
})
export class HomeCard {
  readonly title = input.required<string>();
  readonly icon = input<string>();
  /** Cuántos hay; sin él (o cargando), no se muestra. */
  readonly count = input<number>();
  readonly link = input<string>();
  /** El nombre de la página a la que lleva el enlace. */
  readonly linkLabel = input('');

  protected readonly arrow = lucideArrowUpRight;
}
