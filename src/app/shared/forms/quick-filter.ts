import { Component, computed, input, output, resource, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCirclePlus, lucideCircleX, lucideSearch } from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import type { Option } from '../models';
import { debounced } from '../utils/debounced';

/**
 * Filtro rápido sobre la lista: sin valor, un chip discontinuo que abre un
 * buscador con las opciones; con valor, el chip del filtro aplicado (clic en
 * él lo quita), en el mismo sitio.
 */
@Component({
  selector: 'app-quick-filter',
  imports: [HlmBadgeImports, HlmInputGroupImports, HlmPopoverImports, NgIcon],
  host: { class: 'flex max-w-full' },
  template: `
    @if (value(); as selected) {
      <button
        hlmBadge
        type="button"
        variant="outline"
        class="h-7 max-w-full border-primary/60 px-2.5 hover:bg-accent hover:text-accent-foreground"
        [attr.aria-label]="'Quitar filtro ' + name() + ': ' + selected.label"
        (click)="cleared.emit()"
      >
        <ng-icon [svg]="icon() ?? icons.remove" class="text-muted-foreground" aria-hidden="true" />
        <span class="text-muted-foreground">{{ name() }}:</span>
        <span class="truncate">{{ selected.label }}</span>
      </button>
    } @else {
      <hlm-popover align="start" sideOffset="6" (stateChanged)="opened.set($event === 'open')">
        <button
          hlmPopoverTrigger
          hlmBadge
          type="button"
          variant="outline"
          class="h-7 border-dashed border-foreground/35 px-2.5 text-foreground/80 hover:bg-accent hover:text-accent-foreground"
        >
          <ng-icon [svg]="icons.add" aria-hidden="true" />
          {{ name() }}
        </button>
        <div hlmPopoverContent class="w-64 gap-2 p-2" *hlmPopoverPortal="let ctx">
          <div hlmInputGroup>
            <input
              #box
              hlmInputGroupInput
              type="search"
              autocomplete="off"
              [attr.aria-label]="'Buscar ' + name().toLowerCase()"
              placeholder="Buscar..."
              [value]="search()"
              (input)="search.set(box.value)"
            />
            <div hlmInputGroupAddon>
              <ng-icon [svg]="icons.search" />
            </div>
          </div>
          <div class="relative max-h-64 overflow-y-auto">
            @if (emptyText(); as text) {
              <p class="px-2 py-1.5 text-muted-foreground">{{ text }}</p>
            } @else if (pending()) {
              <p role="status" class="px-2 py-1.5 text-muted-foreground">Buscando...</p>
            } @else if (results.error()) {
              <p role="alert" class="px-2 py-1.5 text-destructive">No se pudo buscar</p>
            } @else {
              <ul>
                @for (option of results.value(); track option.id) {
                  <li>
                    <button
                      type="button"
                      class="flex w-full rounded-sm px-2 py-1.5 text-start hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none"
                      (click)="pick(option); ctx.close()"
                    >
                      <span class="truncate">{{ option.label }}</span>
                    </button>
                  </li>
                } @empty {
                  <li class="px-2 py-1.5 text-muted-foreground">Sin resultados</li>
                }
              </ul>
            }
          </div>
        </div>
      </hlm-popover>
    }
  `,
})
export class QuickFilter {
  readonly name = input.required<string>();
  readonly value = input<Option>();
  readonly fetchOptions = input.required<(search: string) => Promise<Option[]>>();
  /** Aviso en lugar de las opciones, p. ej. si depende de otro filtro sin poner. */
  readonly emptyText = input<string>();
  /** Icono del dato filtrado, en lugar de la equis, con el filtro aplicado. */
  readonly icon = input<string>();
  readonly picked = output<Option>();
  readonly cleared = output<void>();

  protected readonly icons = { add: lucideCirclePlus, remove: lucideCircleX, search: lucideSearch };

  /** No se pide nada hasta abrirlo. */
  protected readonly opened = signal(false);
  protected readonly search = signal('');
  private readonly query = debounced(this.search);

  protected readonly results = resource({
    params: () =>
      this.opened() && !this.emptyText()
        ? { search: this.query().trim(), fetch: this.fetchOptions() }
        : undefined,
    loader: ({ params }) => params.fetch(params.search),
    defaultValue: [],
  });

  /** Mientras corre el debounce ya no valen los resultados anteriores. */
  protected readonly pending = computed(
    () => this.search() !== this.query() || this.results.isLoading(),
  );

  protected pick(option: Option) {
    this.search.set('');
    this.picked.emit(option);
  }
}
