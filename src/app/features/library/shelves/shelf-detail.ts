import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowLeft,
  lucideArrowRightLeft,
  lucideArrowUp,
  lucideBadgeCheck,
  lucideBookCopy,
  lucideFlag,
  lucideHammer,
  lucidePencil,
  lucideRefreshCw,
  lucideSearch,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { debounced } from '../../../shared/utils/debounced';
import { LABEL_ACTIONS, LABEL_BUTTON } from '../books/book';
import { LabelText } from '../books/label-text';
import { WorkingLibrary } from '../working-library';
import { GENERAL_SHELF, type Shelf, type ShelfCopy } from './shelf';
import { ShelfService } from './shelf.service';

/** Detalles del estante elegido en la lista: sus ejemplares, con el título y el tejuelo. */
@Component({
  selector: 'app-shelf-detail',
  imports: [
    HlmBadgeImports,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmInputGroupImports,
    HlmSeparatorImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    LabelText,
    NgIcon,
    RouterLink,
  ],
  // Con la lista al lado, ocupa el alto de la columna y solo los ejemplares hacen scroll.
  host: { class: '@container flex flex-col gap-5 @4xl/main:h-full' },
  template: `
    <button
      hlmBtn
      type="button"
      variant="ghost"
      size="sm"
      class="-ms-2 self-start @4xl/main:hidden"
      (click)="closed.emit()"
    >
      <ng-icon [svg]="icons.back" aria-hidden="true" />
      Volver a la lista
    </button>

    @let s = shelf();
    <section
      aria-labelledby="shelf-heading"
      class="flex min-h-0 flex-col rounded-md border bg-card"
    >
      <header class="flex flex-col gap-2 px-4 py-3">
        <div class="flex min-w-0 items-center gap-2">
          <ng-icon [svg]="icons.shelf" class="shrink-0 text-muted-foreground" aria-hidden="true" />
          <h2 id="shelf-heading" class="min-w-0 truncate font-medium" [title]="s.name">
            {{ s.name }}
          </h2>
          <!-- Como en la tarjeta del estante, junto al nombre. -->
          @if (s.default) {
            <span
              class="flex shrink-0 rounded-sm text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              tabindex="0"
              [hlmTooltip]="general.description"
            >
              <ng-icon [svg]="icons.general" aria-hidden="true" />
              <span class="sr-only">{{ general.label }}</span>
            </span>
          }
          <span
            hlmBadge
            variant="outline"
            class="text-muted-foreground tabular-nums"
            tabindex="0"
            [hlmTooltip]="copiesLabel(s.copies)"
          >
            <ng-icon [svg]="icons.copies" aria-hidden="true" />
            <span aria-hidden="true">{{ s.copies }}</span>
            <span class="sr-only">{{ copiesLabel(s.copies) }}</span>
          </span>
          <!-- Como las cifras de la cabecera, aunque sean 0. -->
          <div class="ms-auto flex shrink-0 items-center gap-4 ps-2">
            @for (a of alerts(); track a.label) {
              <span
                class="flex items-center gap-2 rounded-sm text-sm text-muted-foreground tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                tabindex="0"
                [hlmTooltip]="a.label"
              >
                <ng-icon [svg]="a.icon" class="shrink-0 text-base" aria-hidden="true" />
                <span aria-hidden="true">{{ a.count }}</span>
                <span class="sr-only">{{ a.label }}</span>
              </span>
            }
          </div>
          <hlm-separator orientation="vertical" class="mx-2 h-5" />
          <button
            hlmBtn
            type="button"
            variant="outline"
            size="xs"
            class="h-7 px-2.5"
            (click)="edit.emit()"
          >
            <ng-icon [svg]="icons.edit" />
            Editar
          </button>
        </div>
        <p class="text-xs break-words text-muted-foreground">
          {{ s.description ?? 'Sin descripción' }}
        </p>
      </header>
      <div class="mx-4 h-px shrink-0 bg-border" aria-hidden="true"></div>
      <div hlmInputGroup class="mx-3 mt-3 h-8 w-auto shrink-0">
        <input
          #searchBox
          hlmInputGroupInput
          class="h-8"
          type="search"
          aria-label="Buscar ejemplares del estante"
          placeholder="Buscar por título o tejuelo..."
          [value]="search()"
          (input)="search.set(searchBox.value)"
        />
        <div hlmInputGroupAddon>
          <ng-icon [svg]="icons.search" />
        </div>
      </div>
      @if (copies.error()) {
        <div role="alert" class="flex items-center gap-3 p-4 text-sm text-muted-foreground">
          No se pudieron cargar los ejemplares
          <button hlmBtn type="button" variant="outline" size="sm" (click)="copies.reload()">
            Reintentar
          </button>
        </div>
      } @else if (!shown()) {
        <ul role="status" aria-label="Cargando ejemplares" [class]="list">
          @for (i of placeholders; track i) {
            <li [class]="row">
              <div hlmSkeleton class="h-4 w-10"></div>
              <div [class]="cell">
                <div hlmSkeleton class="h-4 w-40"></div>
                <div hlmSkeleton class="h-3 w-24"></div>
              </div>
              <div class="flex justify-end gap-2">
                @for (b of actionPlaceholders; track b) {
                  <div hlmSkeleton class="size-7 rounded-md"></div>
                }
              </div>
            </li>
          }
        </ul>
      } @else if (shown()?.length) {
        <ul [class]="list" aria-label="Ejemplares del estante">
          @for (c of shown(); track c.id) {
            <li [class]="row" class="bg-muted/40">
              <span class="tabular-nums">#{{ c.id }}</span>
              <div [class]="cell">
                <a
                  class="max-w-full rounded-sm break-words outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  [routerLink]="['/libros', c.bookId]"
                  [queryParams]="{ ejemplar: c.id }"
                >
                  {{ c.bookTitle ?? 'Libro' }}
                </a>
                <span class="max-w-full truncate text-xs text-muted-foreground" title="Tejuelo">
                  @if (c.label) {
                    <app-label-text [text]="c.label" />
                  } @else {
                    ---
                  }
                </span>
              </div>
              <!-- Como en los ejemplares de la página del libro; aún no hacen nada. -->
              <div
                role="group"
                class="flex shrink-0 items-center justify-end gap-2 [&>button]:size-7"
                [attr.aria-label]="'Acciones del ejemplar ' + c.id"
              >
                @if (c.damaged) {
                  <button
                    hlmBtn
                    type="button"
                    variant="outline"
                    class="border-damaged/50 text-damaged hover:text-damaged dark:border-damaged/50"
                    size="icon-sm"
                    aria-label="Reparar"
                    hlmTooltip="Reparar"
                  >
                    <ng-icon [svg]="icons.repair" />
                  </button>
                } @else {
                  <button
                    hlmBtn
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Reportar"
                    hlmTooltip="Reportar"
                    [hlmDropdownMenuTrigger]="report"
                    align="end"
                  >
                    <ng-icon [svg]="icons.report" />
                  </button>
                }
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Mover"
                  hlmTooltip="Mover"
                >
                  <ng-icon [svg]="icons.move" />
                </button>
                @let label = labelActions[c.labelState];
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  [class]="labelButton[c.labelState]"
                  [attr.aria-label]="label.label"
                  [hlmTooltip]="label.label"
                >
                  <ng-icon [svg]="label.icon" />
                </button>
                @let loan = loanAction(c);
                <button
                  hlmBtn
                  type="button"
                  [variant]="c.onLoan ? 'default' : 'outline'"
                  size="icon-sm"
                  [attr.aria-label]="loan.label"
                  [hlmTooltip]="loan.label"
                >
                  <ng-icon [svg]="loan.icon" />
                </button>
              </div>
            </li>
          }
        </ul>
      } @else {
        <p class="p-4 text-sm text-muted-foreground">
          {{
            query()
              ? 'Ningún ejemplar coincide con la búsqueda.'
              : 'No hay ejemplares en este estante.'
          }}
        </p>
      }
    </section>

    <ng-template #report>
      <div hlmDropdownMenu>
        <button hlmDropdownMenuItem type="button">Perdido</button>
        <button hlmDropdownMenuItem type="button">Dañado</button>
      </div>
    </ng-template>
  `,
})
export class ShelfDetail {
  private readonly service = inject(ShelfService);
  private readonly library = inject(WorkingLibrary);

  readonly shelf = input.required<Shelf>();
  /** Volver a la lista, cuando no caben los dos. */
  readonly closed = output<void>();
  /** Cambiar el nombre o la descripción. */
  readonly edit = output<void>();

  /** Aparte, para no volver a pedirlos si solo cambia el estante. */
  private readonly shelfId = computed(() => this.shelf().id);
  /**
   * Una señal suelta y no `linkedSignal` del estante: `debounced` la lee al crearse,
   * antes de que llegue el input.
   */
  protected readonly search = signal('');
  private readonly typed = debounced(computed(() => this.search().trim()));
  /** Al vaciarla (o cambiar de estante) no espera a la pausa. */
  protected readonly query = computed(() => (this.search().trim() ? this.typed() : ''));
  protected readonly copies = resource({
    params: () => {
      const library = this.library.current();
      return library && { id: this.shelfId(), library, search: this.query() };
    },
    loader: ({ params }) => this.service.copies(params.id, params.library, params.search),
  });
  /**
   * Los últimos que llegaron. Mientras se busca se quedan los anteriores, en vez
   * del esqueleto en cada tecla; al cambiar de estante sí se vacía.
   */
  protected readonly shown = linkedSignal<
    { id: number; value: ShelfCopy[] | undefined },
    ShelfCopy[] | undefined
  >({
    source: () => ({
      id: this.shelfId(),
      value: this.copies.status() === 'resolved' ? this.copies.value() : undefined,
    }),
    computation: ({ id, value }, previous) =>
      value ?? (previous?.source.id === id ? previous.value : undefined),
  });

  protected readonly general = GENERAL_SHELF;
  protected readonly labelActions = LABEL_ACTIONS;
  protected readonly labelButton = LABEL_BUTTON;
  protected readonly placeholders = [1, 2, 3];
  protected readonly actionPlaceholders = [1, 2, 3, 4];
  protected readonly icons = {
    back: lucideArrowLeft,
    edit: lucidePencil,
    copies: lucideBookCopy,
    shelf: lucideShelvingUnit,
    general: lucideBadgeCheck,
    repair: lucideHammer,
    report: lucideFlag,
    move: lucideArrowRightLeft,
    search: lucideSearch,
  };

  constructor() {
    // Se vacía al cambiar de estante.
    effect(() => {
      this.shelfId();
      untracked(() => this.search.set(''));
    });
  }

  /** Dañados, con el icono de reparar, y desactualizados, con el de actualizar el tejuelo. */
  protected readonly alerts = computed(() => {
    const s = this.shelf();
    return [
      {
        count: s.damagedCopies,
        label: s.damagedCopies === 1 ? '1 dañado' : `${s.damagedCopies} dañados`,
        icon: lucideHammer,
      },
      {
        count: s.outdatedLabels,
        label: s.outdatedLabels === 1 ? '1 desactualizado' : `${s.outdatedLabels} desactualizados`,
        icon: lucideRefreshCw,
      },
    ];
  });

  protected loanAction(c: ShelfCopy) {
    return c.onLoan
      ? { label: 'Devolver', icon: lucideArrowDown }
      : { label: 'Prestar', icon: lucideArrowUp };
  }

  protected copiesLabel(n: number) {
    return n === 1 ? '1 ejemplar' : `${n} ejemplares`;
  }

  /**
   * Como los ejemplares de un préstamo: número, título (tejuelo debajo) y acciones.
   * Las filas son subgrids, así que el número mide lo del más ancho y alinea entre filas.
   */
  protected readonly list =
    'grid min-h-0 grid-cols-[auto_minmax(0,1fr)_auto] content-start gap-x-5 gap-y-2 overflow-y-auto p-3';
  protected readonly row =
    'col-span-full grid grid-cols-subgrid items-center rounded-md border px-3 py-2 text-sm';
  protected readonly cell = 'flex min-w-0 flex-col items-start gap-0.5';
}
