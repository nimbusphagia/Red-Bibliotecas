import { Component, computed, input } from '@angular/core';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { volumeName, names, type BookListItem } from './book';

interface Field {
  label: string;
  value: string;
}

interface Group {
  title: string;
  fields: Field[];
}

/** Campos de la ficha por grupos, sin los vacíos ni los grupos que se quedan sin nada. */
const groups = (b: BookListItem): Group[] =>
  [
    {
      title: 'Autoría',
      fields: [
        { label: b.writers.length > 1 ? 'Autores' : 'Autor', value: names(b.writers) },
        { label: 'Ilustración', value: names(b.illustrators) },
        { label: 'Traducción', value: names(b.translators) },
        { label: 'Edición', value: names(b.editors) },
      ],
    },
    {
      title: 'Publicación',
      fields: [
        { label: 'Editorial', value: b.publisherName ?? '' },
        { label: 'Colección', value: b.collection ? volumeName(b.collection) : '' },
        { label: 'Serie', value: b.series ? volumeName(b.series) : '' },
        { label: 'País', value: b.country ?? '' },
        { label: 'Año', value: b.publicationYear?.toString() ?? '' },
        { label: 'Páginas', value: b.pageCount?.toString() ?? '' },
      ],
    },
    {
      title: 'Clasificación',
      fields: [
        { label: 'Categoría', value: b.category ?? '' },
        { label: 'Subcategoría', value: b.subcategory ?? '' },
        { label: 'Dewey', value: b.deweyNumber ?? '' },
        { label: 'ISBN', value: b.isbn ?? '' },
      ],
    },
  ]
    .map((g) => ({ ...g, fields: g.fields.filter((f) => f.value) }))
    .filter((g) => g.fields.length);

/** Ficha del libro, encima de sus ejemplares en el panel junto a la lista. */
@Component({
  selector: 'app-book-details',
  imports: [HlmSeparatorImports],
  host: { class: 'block px-4 py-4' },
  template: `
    @let b = book();
    <div class="grid gap-4">
      @if (b.description) {
        <p class="text-sm whitespace-pre-line">{{ b.description }}</p>
      }

      @for (g of groups(); track g.title; let first = $first) {
        @if (!first || b.description) {
          <hlm-separator />
        }
        <section class="grid gap-2.5" [attr.aria-label]="g.title">
          <h4 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {{ g.title }}
          </h4>
          <dl [class]="grid">
            @for (f of g.fields; track f.label) {
              <div class="grid min-w-0 gap-0.5">
                <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                <dd class="text-sm break-words">{{ f.value }}</dd>
              </div>
            }
          </dl>
        </section>
      }
    </div>
  `,
})
export class BookDetails {
  readonly book = input.required<BookListItem>();

  protected readonly groups = computed(() => groups(this.book()));

  /** Campos en columnas según el ancho del panel. */
  protected readonly grid = 'grid grid-cols-2 gap-x-6 gap-y-3 @lg/copies:grid-cols-3';
}
