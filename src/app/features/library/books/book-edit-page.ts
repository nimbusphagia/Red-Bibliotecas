import { Component, computed, inject, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { submit } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { lucideBook, lucideLibrary, lucidePencil } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { ErrorState } from '../../../shared/ui/empty-state';
import { originCrumbs, setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { BookFields, bookError, bookForm } from './book-fields';
import { BookService } from './book.service';

/**
 * Edición de un libro (`libros/:id/editar`): detalles, clasificación y
 * descriptores. Solo se pueden cambiar si es de la institución (no del
 * catálogo compartido). El patrón de tejuelo se edita aparte, en un diálogo
 * desde la página del libro. Al guardar, vuelve a ella.
 */
@Component({
  selector: 'app-book-edit-page',
  imports: [BookFields, ErrorState, HlmButtonImports, HlmSkeletonImports, PageHeader, RouterLink],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header title="Editar libro" [description]="data.value()?.form?.title">
      <div class="ms-auto flex items-center gap-2">
        <a hlmBtn variant="outline" size="sm" [routerLink]="bookLink()" [state]="{ from: origin }"
          >Cancelar</a
        >
        <button
          hlmBtn
          type="submit"
          size="sm"
          form="book-edit"
          [disabled]="!data.hasValue() || saving() || !changed()"
          [attr.aria-busy]="saving()"
        >
          {{ saving() ? 'Guardando…' : 'Guardar' }}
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

    @if (data.error()) {
      <app-error-state title="No se pudo cargar el libro" (retry)="data.reload()" />
    } @else if (data.hasValue()) {
      <form id="book-edit" novalidate (submit)="$event.preventDefault(); save()">
        <app-book-fields [book]="book" [locked]="shared()" />
      </form>
    } @else {
      <div role="status" aria-label="Cargando" [class]="columns">
        <div hlmSkeleton class="h-[36rem]"></div>
        <div class="flex flex-col gap-8">
          <div hlmSkeleton class="h-48"></div>
          <div hlmSkeleton class="h-32"></div>
          <div hlmSkeleton class="h-48"></div>
        </div>
      </div>
    }
  `,
})
export class BookEditPage {
  private readonly service = inject(BookService);
  private readonly router = inject(Router);
  /** De dónde se llegó al libro; vuelve con él al cancelar o guardar. */
  protected readonly origin = originCrumbs([
    { label: 'Libros', link: '/libros', icon: lucideLibrary },
  ]);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);

  private readonly id = computed(() => {
    const id = Number(this.params()?.get('id'));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  });
  protected readonly bookLink = computed(() => ['/libros', this.id()]);

  protected readonly data = resource({
    params: () => this.id(),
    loader: ({ params }) => this.service.editable(params),
  });
  protected readonly shared = computed(() => this.data.value()?.shared ?? false);

  protected readonly book = bookForm(() => this.data.value()?.form);
  private readonly bookChanged = computed(() => this.data.hasValue() && this.book.changed());

  // Guardar

  protected readonly changed = computed(() => !this.shared() && this.bookChanged());
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  constructor() {
    setBreadcrumbs(() => [
      ...this.origin,
      {
        label: this.data.value()?.form.title ?? 'Libro',
        link: `/libros/${this.id()}`,
        icon: lucideBook,
      },
      { label: 'Editar', icon: lucidePencil },
    ]);
  }

  protected save() {
    if (this.saving() || !this.changed()) return;
    void submit(this.book.form, async () => {
      const id = this.id();
      if (id === undefined) return undefined;
      this.saving.set(true);
      this.saveError.set(null);
      try {
        await this.service.update(id, this.book.model());
        await this.router.navigate(['/libros', id], { state: { from: this.origin } });
      } catch (error) {
        this.saveError.set(bookError(error));
      } finally {
        this.saving.set(false);
      }
      return undefined;
    });
  }

  protected readonly columns =
    'grid items-start gap-8 @4xl/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]';
}
