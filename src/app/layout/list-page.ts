import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  Component,
  computed,
  contentChild,
  ElementRef,
  inject,
  input,
  model,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSearch, lucideSearchX } from '@ng-icons/lucide';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { EmptyState, ErrorState } from '../shared/ui/empty-state';
import { LoadMore } from '../shared/ui/load-more';
import type { pagedList } from '../shared/utils/paged-list';
import { stuckBar } from '../shared/utils/stuck-bar';
import { PageHeader } from './page-header';

/**
 * Página de un listado en tarjetas, con la estructura de la de libros: cabecera,
 * barra pegajosa con filtros y buscador, y la lista. La página que lo usa lleva
 * `class: 'contents'` y proyecta los filtros (`<li>`), la acción de la cabecera
 * (`pageAction`) y la tarjeta (`<ng-template #card let-item>`). Con `<ng-template #detail>`,
 * las tarjetas van en una columna a la izquierda y el detalle a su derecha, si hay ancho;
 * entonces la página queda fija y cada columna lleva su propio scroll.
 */
@Component({
  selector: 'app-list-page',
  imports: [
    EmptyState,
    ErrorState,
    HlmInputGroupImports,
    HlmItemImports,
    HlmSkeletonImports,
    LoadMore,
    NgIcon,
    NgTemplateOutlet,
    PageHeader,
  ],
  // Con resultados, la lista llega al borde inferior de la pantalla.
  host: {
    class: 'flex flex-1 flex-col gap-5',
    '[class]': "detail() ? '@4xl/main:min-h-0' : ''",
    '[class.-mb-6]': 'showList()',
    '[class.md:-mb-10]': 'showList()',
    // `title` es un input; sin esto queda también como atributo y sale de tooltip en toda la página.
    '[attr.title]': 'null',
  },
  template: `
    <app-page-header
      #header
      class="pt-2 md:pt-3 [&_p]:mt-1.5"
      [title]="title()"
      [icon]="icon()"
      [description]="description()"
    >
      <ng-content select="[pageAction]" />
    </app-page-header>

    <!-- Barra pegajosa: los márgenes y el padding son los de la lista de libros. -->
    <div
      #bar
      class="sticky -top-2 z-10 -mx-6 -mt-5 flex flex-wrap items-start gap-x-3 gap-y-3 bg-background px-6 transition-[padding,margin,box-shadow] md:-top-3 md:-mx-10 md:px-10"
      [class]="stuck() ? '-mb-1 border-b py-4 shadow-lg' : '-mb-5 border-b border-transparent py-6'"
    >
      <ul class="flex min-w-0 flex-1 flex-wrap gap-2 py-0.5" aria-label="Filtros">
        <ng-content />
      </ul>

      @if (searchLabel(); as label) {
        <div
          hlmInputGroup
          class="order-first h-8 w-full shrink-0"
          [class]="
            (wideSearch() ? '@2xl/main:w-112' : '@2xl/main:w-96') +
            (searchFirst() ? '' : ' @2xl/main:order-none')
          "
        >
          <input
            #searchBox
            hlmInputGroupInput
            class="h-8"
            type="search"
            [attr.aria-label]="label"
            [placeholder]="searchPlaceholder()"
            [value]="search()"
            (input)="search.set(searchBox.value)"
          />
          <div hlmInputGroupAddon>
            <ng-icon [svg]="icons.search" />
          </div>
        </div>
      }
    </div>

    @if (list().error()) {
      <app-error-state title="No se pudo cargar la lista" (retry)="list().reload()" />
    } @else if (showList()) {
      <div
        class="-mx-6 flex flex-1 gap-7 border-t bg-surface px-6 md:-mx-10 md:px-10"
        [class]="detail() ? '@4xl/main:min-h-0' : ''"
      >
        <div
          class="min-w-0 flex-1 pt-7"
          [class]="detail() ? (narrowList() ? narrowListColumn : listColumn) : ''"
          [class.hidden]="detail() && detailOpen()"
        >
          @if (skeleton()) {
            <ul
              role="status"
              aria-label="Cargando"
              class="grid grid-cols-1 pb-5"
              [class]="columns() + ' ' + gap()"
            >
              @for (i of placeholders; track i) {
                <li class="flex min-w-0 flex-col gap-3 rounded-sm border bg-card p-4">
                  @if (placeholder(); as content) {
                    <ng-container *ngTemplateOutlet="content" />
                  } @else {
                    <div class="flex h-5 items-center">
                      <div hlmSkeleton class="h-4 w-2/5"></div>
                    </div>
                    <div class="flex h-4 items-center gap-4">
                      <div hlmSkeleton class="h-3 w-24"></div>
                      <div hlmSkeleton class="h-3 w-28"></div>
                    </div>
                  }
                </li>
              }
            </ul>
          } @else {
            <!-- Con otra búsqueda en camino se ven los resultados anteriores, atenuados. -->
            <div
              class="relative flex flex-col gap-y-5 pb-5 transition-opacity"
              [class]="list().isLoading() ? 'opacity-50 delay-200' : 'delay-0'"
              [attr.aria-busy]="list().isLoading()"
            >
              <ul
                hlmItemGroup
                class="grid auto-rows-fr grid-cols-1"
                [class]="columns() + ' ' + gap()"
              >
                @for (item of list().items(); track item.id) {
                  <li class="flex min-w-0">
                    <ng-container *ngTemplateOutlet="card(); context: { $implicit: item }" />
                  </li>
                }
              </ul>
              @if (list().hasMore()) {
                <app-load-more #end [list]="list()" />
              }
            </div>
          }
        </div>
        @if (detail(); as content) {
          <section
            class="relative min-w-0 flex-1 pt-7 pb-5 @4xl/main:-me-10 @4xl/main:block @4xl/main:overflow-y-auto @4xl/main:border-s @4xl/main:ps-7 @4xl/main:pe-10"
            [class.hidden]="!detailOpen()"
            aria-label="Detalles"
          >
            <ng-container *ngTemplateOutlet="content" />
          </section>
        }
      </div>
    } @else {
      <app-empty-state
        title="Sin resultados"
        description="Prueba con otra búsqueda o quita algún filtro."
        [icon]="icons.empty"
      />
    }
  `,
})
export class ListPage {
  readonly title = input.required<string>();
  readonly icon = input.required<string>();
  readonly description = input.required<string>();
  /** Sin él, no hay buscador. */
  readonly searchLabel = input<string>();
  readonly searchPlaceholder = input('');
  readonly search = model('');
  /** Buscador a la izquierda, con los filtros a continuación. */
  readonly searchFirst = input(false, { transform: booleanAttribute });
  /** Buscador más ancho, para cuando busca en muchos campos. */
  readonly wideSearch = input(false, { transform: booleanAttribute });
  /** Tarjetas anchas: tres columnas solo con la barra lateral plegada. */
  readonly wideCards = input(false, { transform: booleanAttribute });
  /** El espacio entre tarjetas (una clase de Tailwind, escrita entera). */
  readonly gap = input('gap-5');
  /** Tarjetas estrechas: cuatro columnas con la barra lateral plegada. */
  readonly narrowCards = input(false, { transform: booleanAttribute });
  readonly list =
    input.required<Omit<ReturnType<typeof pagedList<object, { id: number }>>, 'patch'>>();
  /** Si aún falta algo para poder pedir la lista, p. ej. la biblioteca. */
  readonly waiting = input(false, { transform: booleanAttribute });

  /** Si hay detalle que ver: sin ancho para los dos, va en lugar de la lista. */
  readonly detailOpen = input(false, { transform: booleanAttribute });
  /** Lista más estrecha junto al detalle, para tarjetas cortas; así el detalle tiene más sitio. */
  readonly narrowList = input(false, { transform: booleanAttribute });

  protected readonly card = contentChild.required<TemplateRef<unknown>>('card');
  protected readonly detail = contentChild<TemplateRef<unknown>>('detail');
  /** El contenido de cada tarjeta del esqueleto, con las medidas de las de verdad. */
  protected readonly placeholder = contentChild<TemplateRef<unknown>>('placeholder');
  private readonly sidebar = inject(HlmSidebarService);
  protected readonly columns = computed(() => {
    if (this.detail()) return '';
    const collapsed = this.sidebar.state() === 'collapsed';
    if (this.wideCards() && !collapsed) return '@2xl/main:grid-cols-2';
    if (this.narrowCards() && collapsed)
      return '@2xl/main:grid-cols-2 @5xl/main:grid-cols-3 @6xl/main:grid-cols-4';
    return '@2xl/main:grid-cols-2 @5xl/main:grid-cols-3';
  });
  /**
   * Con detalle al lado. Los márgenes negativos llevan la barra de scroll hasta el
   * detalle y dejan sitio al foco de las tarjetas, que si no se cortaría.
   */
  protected readonly listColumn =
    '@4xl/main:relative @4xl/main:-ms-1 @4xl/main:-me-7 @4xl/main:block @4xl/main:max-w-120 @4xl/main:overflow-y-auto @4xl/main:ps-1 @4xl/main:pe-7 @5xl/main:max-w-136';
  protected readonly narrowListColumn =
    '@4xl/main:relative @4xl/main:-ms-1 @4xl/main:-me-7 @4xl/main:block @4xl/main:max-w-88 @4xl/main:overflow-y-auto @4xl/main:ps-1 @4xl/main:pe-7 @5xl/main:max-w-96';
  /** Fila del final de la lista, para `pagedList`. */
  readonly end = viewChild('end', { read: ElementRef<HTMLElement> });

  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly header = viewChild.required('header', { read: ElementRef<HTMLElement> });
  protected readonly stuck = stuckBar(this.header, this.bar);

  /** Solo en la primera carga, sin resultados anteriores que mostrar. */
  protected readonly skeleton = computed(
    () => !this.list().loaded() && (this.list().isLoading() || this.waiting()),
  );
  /** Lista (o su esqueleto) en vez del aviso de error o de vacío. */
  protected readonly showList = computed(
    () => !this.list().error() && (this.skeleton() || this.list().items().length > 0),
  );

  protected readonly placeholders = [1, 2, 3, 4, 5, 6];
  protected readonly icons = {
    search: lucideSearch,
    empty: lucideSearchX,
  };
}
