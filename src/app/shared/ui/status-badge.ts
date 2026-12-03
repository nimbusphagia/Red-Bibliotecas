import { Component, input } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

/** Cómo se muestra un estado; `border` y `dot` son clases de color. */
export interface Status {
  label: string;
  /** Qué significa, en un tooltip. */
  description?: string;
  border?: string;
  dot?: string;
}

/** Estado en un chip, con un punto de color si lo lleva. */
@Component({
  selector: 'app-status-badge',
  imports: [HlmBadgeImports, HlmTooltipImports],
  host: { class: 'flex shrink-0' },
  template: `
    @let s = status();
    <span
      hlmBadge
      variant="outline"
      [class]="'gap-1.5 text-muted-foreground ' + (s.border ?? '')"
      [attr.title]="s.description ? null : name()"
      [hlmTooltip]="s.description ?? null"
    >
      @if (s.dot) {
        <span class="size-1.5 shrink-0 rounded-full" [class]="s.dot" aria-hidden="true"></span>
      }
      <span class="sr-only">{{ name() }}:</span>
      {{ s.label }}
    </span>
  `,
})
export class StatusBadge {
  /** De qué es el estado, p. ej. «Reputación». */
  readonly name = input.required<string>();
  readonly status = input.required<Status>();
}
