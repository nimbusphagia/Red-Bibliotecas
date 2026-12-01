import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, Injector, input, resource } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideChevronsUpDown,
  lucideLibrary,
  lucideMaximize2,
  lucideMinimize2,
} from '@ng-icons/lucide';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSidebarHeader, HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../core/auth/session';
import type { AreaNav } from '../nav';

/**
 * Cabecera del menú: logo, que también contrae o expande el menú, y nombre de
 * la institución (o de la app, en plataforma) y del lugar o área. Si hay
 * varios lugares, el nombre del lugar abre un menú para cambiarlo.
 */
@Component({
  selector: 'app-sidebar-brand',
  imports: [HlmDropdownMenuImports, NgIcon],
  hostDirectives: [HlmSidebarHeader],
  // Más alto que la barra superior, con el contenido en medio; contraído, tan
  // alto como ella (h-12), para que el logo quede a su altura.
  host: {
    class:
      'h-20 shrink-0 justify-center transition-[height,padding] group-data-[collapsible=icon]:h-12 group-data-[collapsible=icon]:py-0',
  },
  template: `
    <div
      class="relative flex h-12 w-full items-center gap-2 overflow-hidden p-2 text-sm transition-[width,height,padding] group-data-[collapsible=icon]:w-8! group-data-[collapsible=icon]:p-0!"
    >
      <!-- El logo es el botón: al pasar por encima muestra qué hace. -->
      <button
        type="button"
        class="group/logo relative flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sidebar-primary text-sidebar-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring"
        [attr.aria-label]="toggleLabel()"
        [title]="toggleLabel()"
        (click)="sidebar.toggleSidebar()"
      >
        <ng-icon [svg]="logo" />
        <span
          class="absolute inset-0 flex items-center justify-center bg-sidebar-primary/60 opacity-0 backdrop-blur-[1px] transition-opacity group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100"
          aria-hidden="true"
        >
          <ng-icon [svg]="expanded() ? icons.collapse : icons.expand" />
        </span>
      </button>
      <div class="grid flex-1 gap-0.5 text-start leading-tight">
        <span class="truncate font-medium" [title]="title()">{{ title() }}</span>
        @if (places().length > 1) {
          <button
            type="button"
            class="-mx-1 flex min-w-0 items-center gap-1 rounded-sm px-1 text-xs text-sidebar-muted-foreground outline-none hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            [title]="'Cambiar de biblioteca: ' + subtitle()"
            [hlmDropdownMenuTrigger]="placeMenu"
            align="start"
          >
            <span class="truncate">{{ subtitle() }}</span>
            <ng-icon [svg]="icons.switch" class="shrink-0" />
          </button>
        } @else {
          <span class="truncate text-xs text-sidebar-muted-foreground" [title]="subtitle()">{{
            subtitle()
          }}</span>
        }
      </div>
    </div>

    <ng-template #placeMenu>
      <div hlmDropdownMenu class="min-w-48">
        @for (p of places(); track p.id) {
          <button
            hlmDropdownMenuRadio
            type="button"
            [keepOpen]="false"
            [checked]="p.id === place()?.current()?.id"
            (triggered)="place()?.select(p.id)"
          >
            <span class="truncate">{{ p.name }}</span>
            <hlm-dropdown-menu-radio-indicator />
          </button>
        }
      </div>
    </ng-template>
  `,
})
export class SidebarBrand {
  readonly nav = input.required<AreaNav>();

  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  private readonly injector = inject(Injector);
  protected readonly sidebar = inject(HlmSidebarService);

  /** La institución de la cuenta; las cuentas de plataforma no tienen. */
  private readonly institution = resource({
    params: () => this.session.account()?.institutionId ?? undefined,
    loader: ({ params }) =>
      firstValueFrom(this.http.get<{ name: string }>(`/api/institutions/${params}`)),
  });

  protected readonly title = computed(
    () => (this.institution.hasValue() && this.institution.value().name) || 'Red de Bibliotecas',
  );

  /** Servicio del lugar en el que se trabaja, si el área lo tiene. */
  protected readonly place = computed(() => {
    const place = this.nav().place;
    return place && this.injector.get(place);
  });

  protected readonly places = computed(() => this.place()?.places() ?? []);

  /** El lugar en el que se trabaja si el área lo tiene; si no, el nombre del área. */
  protected readonly subtitle = computed(() => this.place()?.current()?.name || this.nav().name);

  /** En móvil el menú es un panel que se abre encima; ahí el logo lo cierra. */
  protected readonly expanded = computed(
    () => this.sidebar.isMobile() || this.sidebar.state() === 'expanded',
  );
  protected readonly toggleLabel = computed(() =>
    this.expanded() ? 'Contraer el menú' : 'Expandir el menú',
  );

  protected readonly logo = lucideLibrary;
  protected readonly icons = {
    collapse: lucideMinimize2,
    expand: lucideMaximize2,
    switch: lucideChevronsUpDown,
  };
}
