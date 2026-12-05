import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideBookCopy } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { plural } from '../utils/plural';

/** Cuántos ejemplares hay, en un chip con el icono; el texto entero, en un tooltip. */
@Component({
  selector: 'app-copies-badge',
  imports: [HlmBadgeImports, HlmTooltipImports, NgIcon],
  host: { class: 'flex shrink-0' },
  template: `
    <span
      hlmBadge
      variant="outline"
      class="text-muted-foreground tabular-nums"
      tabindex="0"
      [hlmTooltip]="label()"
    >
      <ng-icon [svg]="icon" aria-hidden="true" />
      <span aria-hidden="true">{{ count() }}</span>
      <span class="sr-only">{{ label() }}</span>
    </span>
  `,
})
export class CopiesBadge {
  readonly count = input.required<number>();
  protected readonly label = computed(() => plural(this.count(), 'ejemplar', 'ejemplares'));
  protected readonly icon = lucideBookCopy;
}
