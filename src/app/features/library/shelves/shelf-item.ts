import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { StatusBadge } from '../../../shared/ui/status-badge';
import type { Shelf } from './shelf';

/** Tarjeta de la lista de estantes; el nombre lleva a su página. Debajo, la descripción. */
@Component({
  selector: 'app-shelf-item',
  imports: [HlmItemImports, RouterLink, StatusBadge],
  host: { class: 'contents' },
  template: `
    @let s = shelf();
    <div
      hlmItem
      variant="outline"
      class="relative items-stretch rounded-sm border-foreground/15 bg-card p-4"
    >
      <div hlmItemContent class="min-w-0 gap-3">
        <div class="flex min-w-0 items-center gap-1.5">
          <a
            class="me-auto min-w-0 truncate rounded-sm text-sm font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            [title]="s.name"
            [routerLink]="['/libros/estanteria', s.id]"
          >
            {{ s.name }}
          </a>
          @if (s.default) {
            <app-status-badge name="Estante" [status]="general" />
          }
        </div>

        <p class="truncate text-xs text-muted-foreground" [title]="s.description ?? ''">
          {{ s.description ?? 'Sin descripción' }}
        </p>
      </div>
    </div>
  `,
})
export class ShelfItem {
  readonly shelf = input.required<Shelf>();

  protected readonly general = {
    label: 'General',
    description: 'Donde van los ejemplares nuevos si no se elige otro estante.',
  };
}
