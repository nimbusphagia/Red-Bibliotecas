import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleHelp, lucideSearch, lucideSearchX } from '@ng-icons/lucide';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { PageHeader } from '../../../layout/page-header';
import { EmptyState } from '../../../shared/ui/empty-state';
import { fold } from '../../../shared/utils/matching';
import {
  HELP_STATES,
  HELP_STATES_PAGE,
  HELP_TOPICS,
  helpIcon,
  type HelpPage as HelpPageInfo,
} from './help-topics';

/** Un resultado de la búsqueda: la página y la frase que lo menciona. */
interface HelpResult {
  page: HelpPageInfo;
  snippet: string;
}

/** Lo que dice cada página, frase a frase, para buscar en ella. */
const SEARCHABLE: { page: HelpPageInfo; texts: string[] }[] = [
  ...HELP_TOPICS.map((t) => ({
    page: t,
    texts: [t.title, t.summary, t.intro, ...(t.steps ?? []), ...(t.tips ?? [])],
  })),
  {
    page: HELP_STATES_PAGE,
    texts: HELP_STATES.flatMap((g) => g.states.map((s) => `${s.status.label}: ${s.meaning}`)),
  },
];

/**
 * Ayuda (`ayuda`): un buscador y una tarjeta por tema, que lleva a su página (`ayuda/:tema`), con
 * los estados al final. Al buscar, en lugar de las tarjetas, las páginas que lo mencionan
 * con la frase donde sale.
 */
@Component({
  selector: 'app-help-page',
  imports: [EmptyState, HlmInputGroupImports, NgIcon, PageHeader, RouterLink],
  host: { class: 'flex flex-1 flex-col gap-5 -mb-6 md:-mb-10' },
  template: `
    <app-page-header
      class="pt-2 md:pt-3 [&_p]:mt-1.5"
      title="Ayuda"
      description="Cómo funciona cada parte de la biblioteca, paso a paso."
      [icon]="icons.help"
    />

    <div hlmInputGroup class="mb-2 h-10 w-full max-w-xl">
      <input
        #searchBox
        hlmInputGroupInput
        class="h-10"
        type="search"
        aria-label="Buscar en la ayuda"
        placeholder="¿Qué necesitas hacer? P. ej. «devolver un libro»"
        [value]="search()"
        (input)="search.set(searchBox.value)"
      />
      <div hlmInputGroupAddon>
        <ng-icon [svg]="icons.search" />
      </div>
    </div>

    <!-- Como en las otras páginas: el contenido, en la franja de abajo, de borde a borde. -->
    <div
      class="-mx-6 flex flex-1 flex-col gap-5 border-t bg-surface px-6 pt-7 pb-5 md:-mx-10 md:px-10"
    >
      @if (term()) {
        @if (results().length) {
          <ul class="flex max-w-3xl flex-col gap-2" aria-label="Resultados de la búsqueda">
            @for (r of results(); track r.page.id) {
              <li>
                <a [class]="card" [routerLink]="r.page.id">
                  <span [class]="icon(r.page, 'size-8')" aria-hidden="true"
                    ><ng-icon [svg]="r.page.icon"
                  /></span>
                  <span class="flex min-w-0 flex-col gap-1">
                    <span class="font-medium">{{ r.page.title }}</span>
                    <span class="text-sm text-muted-foreground">{{ r.snippet }}</span>
                  </span>
                </a>
              </li>
            }
          </ul>
        } @else {
          <app-empty-state
            title="Sin resultados"
            description="Prueba con otra palabra, p. ej. «préstamo» o «tejuelo»."
            [icon]="icons.empty"
          />
        }
      } @else {
        <section aria-labelledby="topics-heading" class="flex flex-col gap-3">
          <h2 id="topics-heading" [class]="heading">Temas</h2>
          <ul class="grid gap-3 @xl/main:grid-cols-2 @5xl/main:grid-cols-3">
            @for (t of cards; track t.id) {
              <li class="flex">
                <a [class]="card" [routerLink]="t.id">
                  <span [class]="icon(t, 'size-8')" aria-hidden="true"
                    ><ng-icon [svg]="t.icon"
                  /></span>
                  <span class="flex min-w-0 flex-col gap-1">
                    <span class="font-medium">{{ t.title }}</span>
                    <span class="text-sm text-muted-foreground">{{ t.summary }}</span>
                  </span>
                </a>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
})
export class HelpPage {
  protected readonly search = signal('');
  protected readonly term = computed(() => fold(this.search().trim()));

  /** Las páginas que lo mencionan, con la primera frase donde sale. */
  protected readonly results = computed((): HelpResult[] => {
    const term = this.term();
    return SEARCHABLE.flatMap(({ page, texts }) => {
      const snippet = texts.find((t) => fold(t).includes(term));
      return snippet ? [{ page, snippet }] : [];
    });
  });

  /** Los temas y, al final, los estados. */
  protected readonly cards = [...HELP_TOPICS, HELP_STATES_PAGE];
  protected readonly icon = helpIcon;
  protected readonly heading = 'text-sm font-medium text-muted-foreground';
  /** Una tarjeta que lleva a su página: se marca al pasar por encima. */
  protected readonly card =
    'flex w-full items-start gap-3.5 rounded-md border bg-card p-4 transition-colors hover:bg-muted/50 focus-ring';
  protected readonly icons = {
    help: lucideCircleHelp,
    search: lucideSearch,
    empty: lucideSearchX,
  };
}
