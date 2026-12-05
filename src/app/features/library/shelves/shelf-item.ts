import { Component, input, output } from '@angular/core';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { CopiesBadge } from '../../../shared/ui/copies-badge';
import { GeneralShelfIcon } from './general-shelf-icon';
import type { Shelf } from './shelf';

/**
 * Tarjeta de la lista de estantes: el nombre y los ejemplares. Al pulsarla se
 * elige, para ver sus ejemplares y la descripción.
 */
@Component({
  selector: 'app-shelf-item',
  imports: [CopiesBadge, GeneralShelfIcon, HlmItemImports],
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
            <app-general-shelf-icon class="relative" />
          }
          <app-copies-badge class="relative ms-auto" [count]="s.copies" />
        </div>
      </div>
    </div>
  `,
})
export class ShelfItem {
  readonly shelf = input.required<Shelf>();
  readonly selected = input(false);
  readonly picked = output<void>();
}
