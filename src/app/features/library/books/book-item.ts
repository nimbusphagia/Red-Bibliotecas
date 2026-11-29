import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmItemImports } from '@spartan-ng/helm/item';
import type { BookListItem } from './book';

/**
 * Columnas de la fila, compartidas con la cabecera de la lista para que
 * alineen. Según el ancho se muestran más: título siempre; luego autor y
 * editorial.
 */
export const BOOK_COLUMNS = {
  row: 'grid items-center gap-4 grid-cols-[minmax(0,1fr)] @xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)] @3xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)]',
  author: 'hidden @xl/main:block',
  publisher: 'hidden @3xl/main:block',
} as const;

/** Fila de la lista de libros; toda la fila lleva al detalle. */
@Component({
  selector: 'app-book-item',
  imports: [HlmItemImports, RouterLink],
  host: { class: 'contents' },
  template: `
    @let b = book();
    <a hlmItem size="sm" class="rounded-none px-4 py-3" [routerLink]="['/libros', b.id]">
      <div [class]="cols.row + ' w-full'">
        <span hlmItemTitle class="block w-auto min-w-0 truncate leading-5">{{ b.title }}</span>
        <span [class]="cols.author + ' truncate text-muted-foreground'">{{ b.authorName }}</span>
        <span [class]="cols.publisher + ' truncate text-muted-foreground'">
          {{ b.publisherName }}
        </span>
      </div>
    </a>
  `,
})
export class BookItem {
  readonly book = input.required<BookListItem>();

  protected readonly cols = BOOK_COLUMNS;
}
