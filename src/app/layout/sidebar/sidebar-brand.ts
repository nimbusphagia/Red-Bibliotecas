import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, Injector, input, resource } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideLibrary, lucideMinimize2 } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSidebarHeader, HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../core/auth/session';
import type { AreaNav } from '../nav';

/**
 * Cabecera del menú: logo, nombre de la institución (o de la app, en
 * plataforma), del lugar o área, y botón para contraerlo.
 */
@Component({
  selector: 'app-sidebar-brand',
  imports: [NgIcon, HlmButtonImports],
  hostDirectives: [HlmSidebarHeader],
  template: `
    <div
      class="relative flex h-12 w-full items-center gap-2 overflow-hidden p-2 text-sm transition-[width,height,padding] group-data-[collapsible=icon]:w-8! group-data-[collapsible=icon]:p-0!"
    >
      <div
        class="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
      >
        <ng-icon [svg]="logo" />
      </div>
      <div class="grid flex-1 pe-6 text-start leading-tight">
        <span class="truncate font-medium" [title]="title()">{{ title() }}</span>
        <span class="truncate text-xs text-sidebar-muted-foreground" [title]="subtitle()">{{
          subtitle()
        }}</span>
      </div>
      <button
        hlmBtn
        type="button"
        variant="ghost"
        size="icon-xs"
        class="absolute end-0 top-0 group-data-[collapsible=icon]:hidden"
        aria-label="Contraer el menú"
        (click)="sidebar.toggleSidebar()"
      >
        <ng-icon [svg]="minimize" />
      </button>
    </div>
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

  /** El lugar en el que se trabaja si el área lo tiene; si no, el nombre del área. */
  protected readonly subtitle = computed(() => {
    const { name, place } = this.nav();
    const placeName = place && this.injector.get(place).current()?.name;
    return placeName || name;
  });

  protected readonly logo = lucideLibrary;
  protected readonly minimize = lucideMinimize2;
}
