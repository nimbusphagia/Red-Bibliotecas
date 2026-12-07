import { Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideBook,
  lucideBookCheck,
  lucideBookCopy,
  lucideBookDashed,
  lucideChevronsUpDown,
  lucideCircleCheck,
  lucideCircleDashed,
  lucideClockAlert,
  lucideNotebookPen,
  lucideTag,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { Session } from '../../../core/auth/session';
import { PageHeader } from '../../../layout/page-header';
import { hue } from '../../../shared/ui/hues';
import { BookService } from '../books/book.service';
import { LabelService } from '../labels/label.service';
import { LoanService } from '../loans/loan.service';
import { WorkingLibrary } from '../working-library';
import { ActivityHeatmap } from './activity-heatmap';
import { type HomeStat, HomeStats } from './home-stats';
import { PendingLoans } from './pending-loans';

const DAMAGED = 'border-damaged/40 bg-damaged/15 text-damaged';
const OUTDATED = 'border-outdated/40 bg-outdated/15 text-outdated';

/**
 * Inicio del área de biblioteca: accesos a prestar y devolver, y cómo está la
 * biblioteca de trabajo (préstamos pendientes y las cifras de libros, préstamos y tejuelos).
 */
@Component({
  selector: 'app-home-page',
  imports: [
    ActivityHeatmap,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HomeStats,
    NgIcon,
    PageHeader,
    PendingLoans,
    RouterLink,
  ],
  // Cabecera y contenido en un solo bloque, con el fondo de borde a borde, como en la página de
  // un visitante.
  host: {
    class:
      'flex flex-1 flex-col gap-8 bg-surface -mx-6 -mt-2 -mb-6 px-6 py-5 md:-mx-10 md:-mt-3 md:-mb-10 md:px-10',
  },
  template: `
    <app-page-header
      class="[&_h1]:leading-tight [&_p]:mt-0"
      [title]="library.current()?.name ?? 'Inicio'"
      [description]="institution()"
    >
      <!-- Como en la cabecera del menú: cambia a otra biblioteca de la institución. -->
      @if (library.places().length > 1) {
        <button
          pageTitleAddon
          hlmBtn
          type="button"
          variant="ghost"
          size="icon-sm"
          class="text-muted-foreground"
          aria-label="Cambiar de biblioteca"
          title="Cambiar de biblioteca"
          [hlmDropdownMenuTrigger]="libraryMenu"
          align="start"
        >
          <ng-icon [svg]="icons.switch" />
        </button>
      }
      <div class="ms-auto flex flex-wrap gap-2">
        <a hlmBtn size="sm" routerLink="/prestamos/nuevo">
          <ng-icon [svg]="icons.lend" />
          Prestar
        </a>
        <a hlmBtn size="sm" variant="outline" routerLink="/prestamos">
          <ng-icon [svg]="icons.return" />
          Devolver
        </a>
      </div>
    </app-page-header>

    <ng-template #libraryMenu>
      <div hlmDropdownMenu class="min-w-48">
        @for (l of library.places(); track l.id) {
          <button
            hlmDropdownMenuRadio
            type="button"
            [keepOpen]="false"
            [checked]="l.id === library.current()?.id"
            (triggered)="library.select(l.id)"
          >
            <span class="truncate">{{ l.name }}</span>
            <hlm-dropdown-menu-radio-indicator />
          </button>
        }
      </div>
    </ng-template>

    <div class="flex flex-col gap-6">
      <div [class]="activityRow">
        <app-home-stats
          title="Libros"
          link="/libros"
          [size]="4"
          [stats]="bookStats()"
          [error]="!!books.error()"
          (retry)="books.reload()"
        />
        <app-activity-heatmap />
      </div>

      <div [class]="loansRow">
        <app-pending-loans />

        <div [class]="pair">
          <app-home-stats
            title="Préstamos"
            link="/prestamos"
            [size]="4"
            [stats]="loanStats()"
            [error]="!!loans.error()"
            (retry)="loans.reload()"
          />
          <app-home-stats
            title="Tejuelos"
            link="/libros/tejuelos"
            [size]="3"
            [stats]="labelStats()"
            [error]="!!labels.error()"
            (retry)="labels.reload()"
          />
        </div>
      </div>
    </div>
  `,
})
export class HomePage {
  private readonly bookService = inject(BookService);
  private readonly loanService = inject(LoanService);
  private readonly labelService = inject(LabelService);
  protected readonly library = inject(WorkingLibrary);
  private readonly session = inject(Session);

  protected readonly institution = computed(() => {
    const institution = this.session.institution;
    return institution.hasValue() ? institution.value().name : '';
  });

  protected readonly books = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.bookService.stats(params),
  });
  protected readonly bookStats = computed((): HomeStat[] | undefined => {
    if (!this.books.hasValue()) return undefined;
    const b = this.books.value();
    return [
      { label: 'Libros', value: b.books, icon: lucideBook, tone: hue(0) },
      { label: 'Ejemplares', value: b.copies, icon: lucideBookCopy, tone: hue(1) },
      {
        label: 'Disponibles',
        value: b.available,
        icon: lucideBookCheck,
        tone: hue(2),
        description: 'Ejemplares que se pueden prestar',
      },
      { label: 'Dañados', value: b.damaged, icon: lucideBookDashed, tone: DAMAGED },
    ];
  });

  protected readonly loans = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.loanService.stats(params),
  });
  /** Como las de la lista de préstamos, más el total; aquí los vencidos no cuentan como en curso. */
  protected readonly loanStats = computed((): HomeStat[] | undefined => {
    if (!this.loans.hasValue()) return undefined;
    const l = this.loans.value();
    return [
      { label: 'En curso', value: l.open, icon: lucideCircleDashed, tone: hue(3) },
      { label: 'Vencidos', value: l.overdue, icon: lucideClockAlert, tone: DAMAGED },
      { label: 'Cerrados', value: l.closed, icon: lucideCircleCheck, tone: hue(4) },
      {
        label: 'Total',
        value: l.open + l.overdue + l.closed,
        icon: lucideNotebookPen,
        tone: hue(5),
      },
    ];
  });

  protected readonly labels = resource({
    params: () => this.library.current(),
    loader: ({ params }) => this.labelService.stats(params),
  });
  protected readonly labelStats = computed((): HomeStat[] | undefined => {
    if (!this.labels.hasValue()) return undefined;
    const l = this.labels.value();
    return [
      { label: 'Etiquetados', value: l.LABELLED, icon: lucideTag, tone: hue(6) },
      { label: 'Sin etiquetar', value: l.UNLABELLED, icon: lucideCircleDashed, tone: hue(7) },
      {
        label: 'Desactualizados',
        description: 'Necesitan actualizarse',
        value: l.OUTDATED,
        icon: lucideTriangleAlert,
        tone: OUTDATED,
      },
    ];
  });

  /**
   * Apiladas si no hay ancho. Si lo hay, dos filas de dos columnas, cada una con su proporción:
   * arriba, los libros, estrechos, junto a la actividad, para que quepa el año; abajo, los
   * préstamos pendientes, anchos, junto a las cifras de préstamos y tejuelos. En cada fila, las
   * tarjetas se estiran a la más alta.
   */
  protected readonly loansRow = 'grid gap-6 @6xl/main:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]';
  protected readonly activityRow = 'grid gap-6 @6xl/main:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]';
  /** Préstamos y tejuelos: lado a lado si caben; junto a los préstamos pendientes, uno sobre otro. */
  protected readonly pair =
    'grid min-w-0 gap-6 grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] @6xl/main:grid-cols-1';

  protected readonly icons = {
    lend: lucideArrowUp,
    return: lucideArrowDown,
    switch: lucideChevronsUpDown,
  };
}
