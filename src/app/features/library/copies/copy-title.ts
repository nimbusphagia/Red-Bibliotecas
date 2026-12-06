import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideBarcode } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import type { Crumb } from '../../../layout/breadcrumbs';
import { LabelText } from '../books/label-text';

/** Título del libro de un ejemplar, que lleva a su página, con el tejuelo debajo. */
@Component({
  selector: 'app-copy-title',
  imports: [HlmBadgeImports, HlmTooltipImports, LabelText, NgIcon, RouterLink],
  host: { class: 'flex min-w-0 flex-col items-start gap-0.5' },
  template: `
    <!-- Lo proyectado (p. ej. el número del ejemplar) va junto al título. -->
    <span class="flex max-w-full items-center gap-2">
      <a
        class="min-w-0 rounded-sm break-words focus-ring hover:underline"
        [routerLink]="['/libros', bookId()]"
        [queryParams]="highlight() ? { ejemplar: highlight() } : null"
        [state]="{ from: from() }"
      >
        {{ title() ?? 'Libro' }}
      </a>
      <ng-content />
    </span>
    @if (label() !== undefined) {
      <span class="flex max-w-full items-center gap-1.5 text-xs text-muted-foreground">
        <span class="min-w-0 truncate" title="Tejuelo">
          @if (label(); as text) {
            <app-label-text [text]="text" />
          } @else {
            ---
          }
        </span>
        @if (isbn() !== undefined) {
          @let isbnText = isbn() ? 'ISBN ' + isbn() : 'Sin ISBN';
          <span
            hlmBadge
            variant="outline"
            class="h-4.5 shrink-0 px-1 font-normal text-muted-foreground focus-ring"
            tabindex="0"
            [class.opacity-50]="!isbn()"
            [attr.aria-label]="isbnText"
            [hlmTooltip]="isbnText"
          >
            <ng-icon [svg]="isbnIcon" aria-hidden="true" />
          </span>
        }
      </span>
    }
  `,
})
export class CopyTitle {
  readonly bookId = input.required<number>();
  readonly title = input.required<string | null>();
  /** Sin él, solo el título (quien lo usa pone el tejuelo en otro sitio). */
  readonly label = input<string | null>();
  /**
   * Junto al tejuelo, en un badge con tooltip; con `null`, apagado y "Sin ISBN". Sin pasarlo,
   * no se ve.
   */
  readonly isbn = input<string | null>();
  /** El ejemplar a resaltar en la página del libro. */
  readonly highlight = input<number>();
  /** Las migas de esta página, que la del libro pone delante de su título. */
  readonly from = input<readonly Crumb[]>();

  protected readonly isbnIcon = lucideBarcode;
}
