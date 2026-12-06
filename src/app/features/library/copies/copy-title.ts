import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Crumb } from '../../../layout/breadcrumbs';
import { LabelText } from '../books/label-text';

/** Título del libro de un ejemplar, que lleva a su página, con el tejuelo debajo. */
@Component({
  selector: 'app-copy-title',
  imports: [LabelText, RouterLink],
  host: { class: 'flex min-w-0 flex-col items-start gap-0.5' },
  template: `
    <a
      class="max-w-full rounded-sm break-words focus-ring hover:underline"
      [routerLink]="['/libros', bookId()]"
      [queryParams]="highlight() ? { ejemplar: highlight() } : null"
      [state]="{ from: from() }"
    >
      {{ title() ?? 'Libro' }}
    </a>
    @if (label() !== undefined) {
      <span class="max-w-full truncate text-xs text-muted-foreground" title="Tejuelo">
        @if (label(); as text) {
          <app-label-text [text]="text" />
        } @else {
          ---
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
  /** El ejemplar a resaltar en la página del libro. */
  readonly highlight = input<number>();
  /** Las migas de esta página, que la del libro pone delante de su título. */
  readonly from = input<readonly Crumb[]>();
}
