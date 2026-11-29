import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatContributors, type BookListItem } from './book';

@Component({
  selector: 'app-book-card',
  imports: [RouterLink],
  template: `
    @let b = book();
    <a [routerLink]="['/libros', b.id]">
      <h3>{{ b.title }}</h3>
    </a>
    @if (contributors(); as contributors) {
      <p>{{ contributors }}</p>
    }
    @if (b.publisherName) {
      <p>{{ b.publisherName }}</p>
    }
    <p>{{ copies() }}</p>
    @if (warnings().length) {
      <ul aria-label="Avisos">
        @for (w of warnings(); track w) {
          <li>{{ w }}</li>
        }
      </ul>
    }
    @if (tags().length) {
      <ul aria-label="Clasificación">
        @for (t of tags(); track t) {
          <li>{{ t }}</li>
        }
      </ul>
    }
  `,
})
export class BookCard {
  readonly book = input.required<BookListItem>();

  protected readonly contributors = computed(() => formatContributors(this.book().collaborators));

  protected readonly copies = computed(() => {
    const n = this.book().activeCount;
    return `${n} ${n === 1 ? 'ejemplar' : 'ejemplares'}`;
  });

  protected readonly warnings = computed(() => {
    const b = this.book();
    return [
      b.damagedCount > 0 && 'Ejemplares deteriorados',
      b.outdatedCount > 0 && 'Tejuelos desactualizados',
    ].filter((w): w is string => !!w);
  });

  protected readonly tags = computed(() => {
    const b = this.book();
    return [
      b.seriesName && `"${b.seriesName}"`,
      b.collectionName,
      b.categoryName,
      b.subcategoryName,
    ].filter((t): t is string => !!t);
  });
}
