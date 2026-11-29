import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { formatContributors, type BookListItem } from './book';

/**
 * Columnas de la fila, compartidas con la cabecera de la lista para que
 * alineen. Según el ancho se muestran más: título y ejemplares siempre; luego
 * autor, editorial y clasificación.
 */
export const BOOK_COLUMNS = {
  row: 'grid items-center gap-4 grid-cols-[minmax(0,1fr)_5.5rem] @xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_5.5rem] @3xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_5.5rem] @5xl/main:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_5.5rem]',
  author: 'hidden @xl/main:block',
  publisher: 'hidden @3xl/main:block',
  classification: 'hidden @5xl/main:block',
  copies: 'text-end tabular-nums',
} as const;

/** Fila de la lista de libros; toda la fila lleva al detalle. */
@Component({
  selector: 'app-book-item',
  imports: [HlmItemImports, RouterLink],
  host: { class: 'contents' },
  template: `
    @let b = book();
    <a hlmItem size="sm" class="rounded-none px-4" [routerLink]="['/libros', b.id]">
      <div [class]="cols.row + ' w-full'">
        <span hlmItemTitle class="block w-auto truncate leading-5">{{ b.title }}</span>
        <span [class]="cols.author + ' truncate text-muted-foreground'">{{ contributors() }}</span>
        <span [class]="cols.publisher + ' truncate text-muted-foreground'">
          {{ b.publisherName }}
        </span>
        <span [class]="cols.classification + ' truncate text-muted-foreground'">
          {{ classification() }}
        </span>
        <span [class]="cols.copies">
          {{ b.activeCount }}<span class="sr-only"> {{ copiesUnit() }}</span>
        </span>
      </div>
    </a>
  `,
})
export class BookItem {
  readonly book = input.required<BookListItem>();

  protected readonly cols = BOOK_COLUMNS;

  protected readonly contributors = computed(() => formatContributors(this.book().collaborators));

  protected readonly classification = computed(() => {
    const b = this.book();
    return [b.categoryName, b.subcategoryName].filter(Boolean).join(' · ');
  });

  protected readonly copiesUnit = computed(() =>
    this.book().activeCount === 1 ? 'ejemplar' : 'ejemplares',
  );
}
