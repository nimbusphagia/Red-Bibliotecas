import { Component, inject, signal } from '@angular/core';
import { submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { lucideLibrary, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { originCrumbs, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { BookFields, bookError, bookForm } from './book-fields';
import { BookService } from './book.service';

/**
 * Alta de un libro propio de la institución (`libros/nuevo`): detalles,
 * clasificación y descriptores. El tejuelo se arma al dar de alta sus
 * ejemplares. Al crearlo, va a la página del libro.
 */
@Component({
  selector: 'app-new-book-page',
  imports: [BookFields, HlmButtonImports, PageHeader, RouterLink],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header title="Nuevo libro">
      <div class="ms-auto flex items-center gap-2">
        <a hlmBtn variant="outline" size="sm" routerLink="/libros">Cancelar</a>
        <button hlmBtn type="submit" size="sm" form="book-new" [disabled]="saving()">
          {{ saving() ? 'Creando…' : 'Crear' }}
        </button>
      </div>
    </app-page-header>

    @if (saveError(); as message) {
      <p
        role="alert"
        class="rounded-md border border-destructive/40 px-4 py-3 text-sm text-destructive"
      >
        {{ message }}
      </p>
    }

    <form id="book-new" novalidate (submit)="$event.preventDefault(); save()">
      <app-book-fields [book]="book" />
    </form>
  `,
})
export class NewBookPage {
  private readonly service = inject(BookService);
  private readonly router = inject(Router);
  private readonly origin = originCrumbs([
    { label: 'Libros', link: '/libros', icon: lucideLibrary },
  ]);

  protected readonly book = bookForm(() => undefined);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  constructor() {
    setBreadcrumbs(() => [...this.origin, { label: 'Nuevo', icon: lucidePlus }]);
  }

  protected save() {
    if (this.saving()) return;
    void submit(this.book.form, async () => {
      this.saving.set(true);
      this.saveError.set(null);
      try {
        const id = await this.service.create(this.book.model());
        await this.router.navigate(['/libros', id], { state: { from: this.origin } });
      } catch (error) {
        this.saveError.set(bookError(error));
      } finally {
        this.saving.set(false);
      }
      return undefined;
    });
  }
}
