import { Component } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideBadgeCheck } from '@ng-icons/lucide';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

/** Marca del estante general, junto a su nombre; qué es, en un tooltip. */
@Component({
  selector: 'app-general-shelf-icon',
  imports: [HlmTooltipImports, NgIcon],
  host: { class: 'flex shrink-0' },
  template: `
    <span
      class="flex rounded-sm text-primary focus-ring"
      tabindex="0"
      hlmTooltip="Donde van los ejemplares nuevos si no se elige otro estante."
    >
      <ng-icon [svg]="icon" aria-hidden="true" />
      <span class="sr-only">Estante general</span>
    </span>
  `,
})
export class GeneralShelfIcon {
  protected readonly icon = lucideBadgeCheck;
}
