import { Component, computed, effect, ElementRef, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideArrowRight,
  lucideCircleHelp,
  lucideFileQuestion,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { setBreadcrumbs } from '../../../layout/breadcrumbs';
import { PageHeader } from '../../../layout/page-header';
import { EmptyState } from '../../../shared/ui/empty-state';
import { StatusBadge } from '../../../shared/ui/status-badge';
import { HELP_PAGES, HELP_STATES, HELP_TOPICS, helpIcon } from './help-topics';

/**
 * Una página de la ayuda (`ayuda/:tema`): con la cabecera de la portada, un tema en pasos
 * cortos o los estados (con ancho, los pasos y los consejos lado a lado), con la anterior y la
 * siguiente al final para seguir leyendo sin volver a la portada.
 */
@Component({
  selector: 'app-help-article',
  imports: [EmptyState, HlmButtonImports, NgIcon, PageHeader, RouterLink, StatusBadge],
  // Llena el alto del área con scroll, para que el pie quede abajo aunque haya poco contenido.
  host: { class: 'flex flex-1 flex-col gap-5 -mb-6 md:-mb-10' },
  template: `
    @if (page(); as p) {
      <app-page-header
        class="pt-2 md:pt-3 [&_p]:mt-1.5"
        [title]="p.title"
        [description]="p.summary"
      >
        <span pageLead [class]="icon(p, 'size-11')" aria-hidden="true"
          ><ng-icon [svg]="p.icon" size="1.25rem"
        /></span>
      </app-page-header>

      <!-- Como en la portada: el contenido, en la franja de abajo, de borde a borde. -->
      <article
        class="-mx-6 flex flex-1 flex-col gap-6 border-t bg-surface px-6 pt-7 pb-5 md:-mx-10 md:px-10"
        [attr.aria-label]="p.title"
      >
        <!-- En un recuadro como el de la clasificación en la página del libro. -->
        <section
          class="flex flex-col rounded-sm border border-dashed border-foreground/25"
          aria-labelledby="content-heading"
        >
          <div class="flex h-11 shrink-0 items-center px-4">
            <h2 id="content-heading" [class]="heading">
              {{ topic() ? 'Cómo se hace' : 'Estados' }}
            </h2>
          </div>
          <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
          <div class="flex flex-col gap-5 p-4">
            @if (topic(); as t) {
              <p class="text-sm/6">{{ t.intro }}</p>
              <!-- Con ancho, los pasos y, al lado, los consejos y el botón a la sección. -->
              <div
                class="grid items-start gap-5 @3xl/main:grid-cols-[minmax(0,1fr)_24rem] @3xl/main:gap-10"
              >
                @if (t.steps; as steps) {
                  <ol class="flex flex-col gap-2.5" aria-label="Pasos">
                    @for (step of steps; track $index) {
                      <li class="flex gap-3">
                        <span
                          class="flex size-6 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-medium tabular-nums"
                          aria-hidden="true"
                          >{{ $index + 1 }}</span
                        >
                        <span class="text-sm/6">{{ step }}</span>
                      </li>
                    }
                  </ol>
                }
                <div class="flex flex-col gap-5">
                  @if (t.tips; as tips) {
                    <section
                      aria-labelledby="tips-heading"
                      class="flex flex-col gap-2 rounded-lg border bg-muted/40 p-4"
                    >
                      <h2 id="tips-heading" [class]="heading">Ten en cuenta</h2>
                      <ul class="flex list-disc flex-col gap-1.5 ps-4 text-sm/6">
                        @for (tip of tips; track $index) {
                          <li>{{ tip }}</li>
                        }
                      </ul>
                    </section>
                  }
                  @if (t.link; as link) {
                    <a hlmBtn size="sm" class="self-start" [routerLink]="link.href">
                      {{ link.label }}
                      <ng-icon [svg]="icons.next" />
                    </a>
                  }
                </div>
              </div>
            } @else {
              <p class="text-sm/6">
                Las etiquetas de colores que ves junto a ejemplares, préstamos y visitantes. Detente
                sobre una en la aplicación para ver también lo que significa.
              </p>
              <div class="grid items-start gap-5 @3xl/main:grid-cols-2">
                @for (group of states; track group.title) {
                  <section class="flex flex-col gap-2" [attr.aria-label]="group.title">
                    <h2 [class]="heading">{{ group.title }}</h2>
                    <dl class="flex flex-col divide-y rounded-lg border bg-card px-4">
                      @for (s of group.states; track s.status.label) {
                        <div class="flex items-start gap-3 py-2.5">
                          <dt class="w-32 shrink-0">
                            <app-status-badge [name]="group.title" [status]="s.status" />
                          </dt>
                          <dd class="text-sm/5 text-muted-foreground">{{ s.meaning }}</dd>
                        </div>
                      }
                    </dl>
                  </section>
                }
              </div>
            }
          </div>
        </section>

        <!--
          Al pie, abajo del todo: la anterior y la siguiente, en el orden de la portada, para
          seguir leyendo.
        -->
        <footer class="mt-auto border-t pt-5">
          <nav aria-label="Otras páginas de la ayuda" class="flex flex-wrap items-center gap-3">
            @if (previous(); as prev) {
              <a [class]="pager" [routerLink]="['/ayuda', prev.id]">
                <span [class]="pagerLabel">
                  <ng-icon [svg]="icons.previous" />
                  Anterior
                </span>
                <span class="text-sm font-medium">{{ prev.title }}</span>
              </a>
            } @else {
              <a [class]="pager" routerLink="/ayuda">
                <span [class]="pagerLabel">
                  <ng-icon [svg]="icons.previous" />
                  Volver
                </span>
                <span class="text-sm font-medium">Todos los temas</span>
              </a>
            }
            @if (next(); as nxt) {
              <a [class]="pager + ' ms-auto items-end text-end'" [routerLink]="['/ayuda', nxt.id]">
                <span [class]="pagerLabel">
                  Siguiente
                  <ng-icon [svg]="icons.next" />
                </span>
                <span class="text-sm font-medium">{{ nxt.title }}</span>
              </a>
            }
          </nav>
        </footer>
      </article>
    } @else {
      <div class="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 pt-8">
        <app-empty-state
          title="No existe esa página de la ayuda"
          description="Puede que el enlace esté mal. Vuelve a la ayuda para ver todos los temas."
          [icon]="icons.missing"
        />
        <a hlmBtn variant="outline" size="sm" routerLink="/ayuda">Ir a la ayuda</a>
      </div>
    }
  `,
})
export class HelpArticle {
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);
  private readonly index = computed(() =>
    HELP_PAGES.findIndex((p) => p.id === this.params()?.get('tema')),
  );
  protected readonly page = computed(() => HELP_PAGES[this.index()]);
  /** Si es un tema (y no los estados), con sus pasos. */
  protected readonly topic = computed(() => HELP_TOPICS.find((t) => t === this.page()));
  protected readonly previous = computed(() =>
    this.index() > 0 ? HELP_PAGES[this.index() - 1] : undefined,
  );
  protected readonly next = computed(() =>
    this.index() >= 0 ? HELP_PAGES[this.index() + 1] : undefined,
  );

  protected readonly states = HELP_STATES;
  protected readonly icon = helpIcon;
  protected readonly heading = 'text-sm font-semibold';
  protected readonly pager =
    'flex min-w-44 flex-col gap-1 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/50 focus-ring';
  protected readonly pagerLabel = 'flex items-center gap-1.5 text-xs text-muted-foreground';
  protected readonly icons = {
    previous: lucideArrowLeft,
    next: lucideArrowRight,
    missing: lucideFileQuestion,
  };

  constructor() {
    setBreadcrumbs(() => [
      { label: 'Ayuda', link: '/ayuda', icon: lucideCircleHelp },
      { label: this.page()?.title ?? 'No encontrada' },
    ]);
    // La página se reusa al pasar a la anterior o la siguiente: vuelve arriba.
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => {
      this.index();
      host.scrollIntoView({ block: 'start' });
    });
  }
}
