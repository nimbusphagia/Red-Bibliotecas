import { Component, computed, input, type ResourceRef } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { volumeName, type BookDetail } from './book';

interface Field {
  label: string;
  value: string;
}

interface Group {
  title: string;
  fields: Field[];
}

/** Campos de la ficha por grupos, sin los vacíos ni los grupos que se quedan sin nada. */
const groups = (b: BookDetail): Group[] =>
  [
    {
      title: 'Autoría',
      fields: [
        { label: b.writers.length > 1 ? 'Autores' : 'Autor', value: b.writers.join(', ') },
        { label: 'Ilustración', value: b.illustrators.join(', ') },
        { label: 'Traducción', value: b.translators.join(', ') },
        { label: 'Edición', value: b.editors.join(', ') },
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
  imports: [HlmButtonImports, HlmSeparatorImports, HlmSkeletonImports],
  host: { class: 'block px-4 py-4' },
  template: `
    @if (book().error()) {
      <div role="alert" class="flex items-center gap-3 text-sm text-muted-foreground">
        No se pudieron cargar los detalles
        <button hlmBtn type="button" variant="outline" size="sm" (click)="book().reload()">
          Reintentar
        </button>
      </div>
    } @else if (book().isLoading()) {
      <div role="status" aria-label="Cargando detalles" class="grid gap-4">
        <div class="grid gap-1.5">
          <div hlmSkeleton class="h-4 w-full"></div>
          <div hlmSkeleton class="h-4 w-2/3"></div>
        </div>
        <div [class]="grid">
          @for (i of placeholders; track i) {
            <div class="grid gap-1">
              <div hlmSkeleton class="h-3 w-16"></div>
              <div hlmSkeleton class="h-4 w-32"></div>
            </div>
          }
        </div>
      </div>
    } @else if (book().value(); as b) {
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
    }
  `,
})
export class BookDetails {
  /** La carga la lista, que también pone las etiquetas junto al título. */
  readonly book = input.required<ResourceRef<BookDetail | undefined>>();

  protected readonly groups = computed(() => {
    const b = this.book().value();
    return b ? groups(b) : [];
  });

  /** Campos en columnas según el ancho del panel. */
  protected readonly grid = 'grid grid-cols-2 gap-x-6 gap-y-3 @lg/copies:grid-cols-3';
  protected readonly placeholders = [0, 1, 2, 3, 4, 5];
}
