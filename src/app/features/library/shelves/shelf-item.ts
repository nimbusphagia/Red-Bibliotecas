import { Component, computed, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideBadgeCheck, lucideBookCopy } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { GENERAL_SHELF, type Shelf } from './shelf';

/**
 * Tarjeta de la lista de estantes: el nombre y los ejemplares. Al pulsarla se
 * elige, para ver sus ejemplares y la descripción.
 */
@Component({
  selector: 'app-shelf-item',
  imports: [HlmBadgeImports, HlmItemImports, HlmTooltipImports, NgIcon],
  host: { class: 'contents' },
  template: `
    @let s = shelf();
    <div
      hlmItem
      variant="outline"
      class="relative items-stretch rounded-sm bg-card p-4"
      [class]="selected() ? 'border-primary' : 'border-foreground/15 hover:border-foreground/35'"
    >
      <div hlmItemContent class="min-w-0 gap-3">
        <!-- Lo de la derecha va por encima del botón, para que se vean sus tooltips. -->
        <div class="flex min-w-0 items-center gap-1.5">
          <!-- El botón cubre toda la tarjeta. -->
          <button
            type="button"
            class="min-w-0 text-start text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-sm focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
            [attr.aria-pressed]="selected()"
            (click)="picked.emit()"
          >
            <span class="block truncate" [title]="s.name">{{ s.name }}</span>
          </button>
          @if (s.default) {
            <span
              class="relative flex shrink-0 rounded-sm text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              tabindex="0"
              [hlmTooltip]="general.description"
            >
              <ng-icon [svg]="icons.general" aria-hidden="true" />
              <span class="sr-only">{{ general.label }}</span>
            </span>
          }
          <span
            hlmBadge
            variant="outline"
            class="relative ms-auto text-muted-foreground tabular-nums"
            tabindex="0"
            [hlmTooltip]="copiesLabel()"
          >
            <ng-icon [svg]="icons.copies" aria-hidden="true" />
            <span aria-hidden="true">{{ s.copies }}</span>
            <span class="sr-only">{{ copiesLabel() }}</span>
          </span>
        </div>
      </div>
    </div>
  `,
})
export class ShelfItem {
  readonly shelf = input.required<Shelf>();
  readonly selected = input(false);
  readonly picked = output<void>();

  protected readonly general = GENERAL_SHELF;
  protected readonly icons = { copies: lucideBookCopy, general: lucideBadgeCheck };

  protected readonly copiesLabel = computed(() => {
    const n = this.shelf().copies;
    return n === 1 ? '1 ejemplar' : `${n} ejemplares`;
  });
}
