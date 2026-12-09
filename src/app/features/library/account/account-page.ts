import { Component, computed, inject, resource, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideAtSign,
  lucideBuilding2,
  lucideChevronsUpDown,
  lucideEllipsis,
  lucideKeyRound,
  lucideLibrary,
  lucideLogOut,
  lucidePencil,
  lucidePlus,
  lucideShieldCheck,
  lucideUserCheck,
  lucideUserRound,
  lucideUsers,
  lucideUserX,
} from '@ng-icons/lucide';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { LOGIN_PATH, ROLE_LABEL } from '../../../core/auth/account';
import { Session } from '../../../core/auth/session';
import { Theme, THEMES, type ThemeId } from '../../../core/theme';
import { PageHeader } from '../../../layout/page-header';
import { EmptyState } from '../../../shared/ui/empty-state';
import { hue } from '../../../shared/ui/hues';
import { RetryAlert } from '../../../shared/ui/retry-alert';
import { WorkingLibrary } from '../working-library';
import { PasswordForm } from './password-form';
import type { StaffAccount } from './staff';
import { StaffDialog, type StaffDialogData } from './staff-dialog';
import { StaffService } from './staff.service';

/**
 * Mi cuenta (`cuenta`, y `plataforma/cuenta`): los datos de la cuenta y, si es de una
 * institución, dónde trabaja (con la biblioteca de trabajo, que también se elige en la cabecera
 * del menú), el cambio de contraseña, el cierre de sesión y, si hay más de un tema, el tema. Al
 * bibliotecario, además, el personal de su institución: crear cuentas, cambiarles el nombre,
 * restablecerles la clave y activarlas o desactivarlas.
 */
@Component({
  selector: 'app-account-page',
  imports: [
    EmptyState,
    HlmBadgeImports,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    NgIcon,
    PageHeader,
    PasswordForm,
    RetryAlert,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header [title]="name()" [description]="'@' + (account()?.username ?? '')">
      <span
        pageLead
        class="flex size-12 shrink-0 items-center justify-center rounded-full border bg-muted text-muted-foreground"
        aria-hidden="true"
      >
        <ng-icon [svg]="icons.account" size="1.5rem" />
      </span>
      @if (role(); as r) {
        <span pageTitleAddon hlmBadge variant="outline" class="text-muted-foreground">{{ r }}</span>
      }
      <!-- En la demo todos comparten la cuenta: sin salir, sin clave y el personal solo se mira. -->
      @if (!demo()) {
        <button hlmBtn type="button" variant="outline" class="ms-auto" (click)="logout()">
          <ng-icon [svg]="icons.logout" />
          Cerrar sesión
        </button>
      }
    </app-page-header>

    <div [class]="columns">
      <div class="flex min-w-0 flex-col gap-5">
        <section aria-labelledby="details-heading" [class]="card">
          <h2 id="details-heading" [class]="heading">Detalles</h2>
          <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
          <dl class="grid px-4 pt-3">
            @for (f of fields(); track f.label; let i = $index) {
              <div class="mb-3 flex min-w-0 items-center gap-2.5">
                <span [class]="fieldIcon(hue(i))" aria-hidden="true"
                  ><ng-icon [svg]="f.icon"
                /></span>
                <div class="min-w-0 flex-1 text-sm">
                  <dt class="text-xs text-muted-foreground">{{ f.label }}</dt>
                  <dd class="truncate">{{ f.value }}</dd>
                </div>
                <!-- La de trabajo, la misma que en la cabecera del menú; solo si hay donde elegir. -->
                @if (f.library && places().length > 1) {
                  <button
                    hlmBtn
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    class="-me-1.5 size-7 shrink-0"
                    aria-label="Cambiar de biblioteca"
                    hlmTooltip="Cambiar de biblioteca"
                    [hlmDropdownMenuTrigger]="libraryMenu"
                    align="end"
                  >
                    <ng-icon [svg]="icons.switch" />
                  </button>
                }
              </div>
            }
          </dl>
        </section>

        <ng-template #libraryMenu>
          <div hlmDropdownMenu class="min-w-48">
            @for (p of places(); track p.id) {
              <button
                hlmDropdownMenuRadio
                type="button"
                [keepOpen]="false"
                [checked]="p.id === currentLibrary()?.id"
                (triggered)="library.select(p.id)"
              >
                <span class="truncate">{{ p.name }}</span>
                <hlm-dropdown-menu-radio-indicator />
              </button>
            }
          </div>
        </ng-template>

        @if (themes.length > 1) {
          <section aria-labelledby="preferences-heading" [class]="card">
            <h2 id="preferences-heading" [class]="heading">Preferencias</h2>
            <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
            <div class="flex flex-col gap-1.5 p-4">
              <label for="account-theme" class="text-xs text-muted-foreground">Tema</label>
              <hlm-native-select
                class="w-full"
                selectId="account-theme"
                [value]="theme.current()"
                (valueChange)="selectTheme($event)"
              >
                @for (t of themes; track t.id) {
                  <option
                    hlmNativeSelectOption
                    [value]="t.id"
                    [selected]="t.id === theme.current()"
                  >
                    {{ t.label }}
                  </option>
                }
              </hlm-native-select>
            </div>
          </section>
        }
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <!-- Pequeña: el título y sus acciones; el cambio de contraseña se abre con su botón. -->
        @if (!demo()) {
          <section aria-labelledby="security-heading" [class]="card">
            <header class="flex h-11 shrink-0 items-center gap-2 px-4">
              <h2 id="security-heading" class="text-sm font-medium text-muted-foreground">
                Seguridad
              </h2>
              <div class="ms-auto -me-1.5 flex items-center gap-2">
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-controls="password-content"
                  [attr.aria-expanded]="passwordOpen()"
                  [class.bg-accent]="passwordOpen()"
                  (click)="passwordOpen.set(!passwordOpen())"
                >
                  <ng-icon [svg]="icons.reset" />
                  Contraseña
                </button>
              </div>
            </header>
            @if (passwordOpen()) {
              <div id="password-content">
                <div class="mx-4 h-px bg-border" aria-hidden="true"></div>
                <div class="max-w-sm p-4">
                  <app-password-form />
                </div>
              </div>
            }
          </section>
        }

        @if (librarian()) {
          <section aria-labelledby="staff-heading" [class]="card + ' min-h-96'">
            <header class="flex h-11 shrink-0 items-center px-4">
              <h2 id="staff-heading" class="text-sm font-medium text-muted-foreground">Personal</h2>
              @if (!demo()) {
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  size="sm"
                  class="ms-auto -me-1.5"
                  (click)="openStaff({ mode: 'create' })"
                >
                  <ng-icon [svg]="icons.add" />
                  Nueva cuenta
                </button>
              }
            </header>
            <div class="mx-4 h-px bg-border" aria-hidden="true"></div>

            <div class="flex flex-col gap-3 p-4">
              @if (staffError(); as message) {
                <p role="alert" class="text-sm text-destructive">{{ message }}</p>
              }
              @if (staff.error()) {
                <app-retry-alert
                  message="No se pudo cargar el personal."
                  (retry)="staff.reload()"
                />
              } @else if (staff.hasValue()) {
                @if (staff.value().length) {
                  <ul class="flex flex-col divide-y">
                    @for (s of staff.value(); track s.id) {
                      <li class="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                        <span
                          class="flex size-9 shrink-0 items-center justify-center rounded-full border text-muted-foreground"
                          [class.opacity-50]="!s.active"
                          aria-hidden="true"
                        >
                          <ng-icon [svg]="icons.account" />
                        </span>
                        <div
                          class="min-w-0 flex-1 text-sm"
                          [class.text-muted-foreground]="!s.active"
                        >
                          <p class="truncate font-medium">{{ s.fullName }}</p>
                          <p class="truncate text-xs text-muted-foreground">
                            {{ '@' + s.username }}
                          </p>
                        </div>
                        @if (!s.active) {
                          <span hlmBadge variant="secondary" class="text-muted-foreground">
                            Inactiva
                          </span>
                        } @else if (s.mustChangePassword) {
                          <span
                            hlmBadge
                            variant="outline"
                            class="text-muted-foreground"
                            title="Tiene que cambiar la contraseña al ingresar"
                          >
                            Clave temporal
                          </span>
                        }
                        @if (!demo()) {
                          <button
                            hlmBtn
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            class="size-7"
                            [attr.aria-label]="'Acciones de ' + s.fullName"
                            [hlmDropdownMenuTrigger]="rowMenu"
                            align="end"
                          >
                            <ng-icon [svg]="icons.more" />
                          </button>
                          <ng-template #rowMenu>
                            <div hlmDropdownMenu class="min-w-52">
                              <button
                                hlmDropdownMenuItem
                                type="button"
                                (triggered)="openStaff({ mode: 'rename', account: s })"
                              >
                                <ng-icon [svg]="icons.edit" />
                                Editar nombre
                              </button>
                              <button
                                hlmDropdownMenuItem
                                type="button"
                                (triggered)="openStaff({ mode: 'reset', account: s })"
                              >
                                <ng-icon [svg]="icons.reset" />
                                Restablecer contraseña
                              </button>
                              <hlm-dropdown-menu-separator />
                              @if (s.active) {
                                <button
                                  hlmDropdownMenuItem
                                  type="button"
                                  variant="destructive"
                                  (triggered)="openStaff({ mode: 'deactivate', account: s })"
                                >
                                  <ng-icon [svg]="icons.deactivate" />
                                  Desactivar
                                </button>
                              } @else {
                                <button hlmDropdownMenuItem type="button" (triggered)="activate(s)">
                                  <ng-icon [svg]="icons.activate" />
                                  Activar
                                </button>
                              }
                            </div>
                          </ng-template>
                        }
                      </li>
                    }
                  </ul>
                } @else {
                  <app-empty-state
                    title="Sin personal"
                    description="Crea una cuenta para cada persona que atiende la biblioteca."
                    [icon]="icons.staff"
                  />
                }
              } @else {
                <div role="status" aria-label="Cargando" class="flex flex-col gap-3">
                  @for (_ of [1, 2, 3]; track $index) {
                    <div hlmSkeleton class="h-10 w-full"></div>
                  }
                </div>
              }
            </div>
          </section>
        }
      </div>
    </div>
  `,
})
export class AccountPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly dialog = inject(HlmDialogService);
  private readonly staffService = inject(StaffService);
  protected readonly library = inject(WorkingLibrary);
  protected readonly theme = inject(Theme);
  protected readonly themes = THEMES;

  protected readonly account = this.session.account;
  protected readonly name = computed(() => this.account()?.fullName ?? 'Cuenta');
  protected readonly role = computed(() => {
    const role = this.account()?.role;
    return role ? ROLE_LABEL[role] : undefined;
  });
  /** Solo el bibliotecario gestiona al personal; SpringLMS rechaza al resto. */
  protected readonly librarian = computed(() => this.account()?.role === 'LIBRARIAN');
  protected readonly demo = computed(() => this.account()?.demo ?? false);

  protected readonly places = this.library.places;
  protected readonly currentLibrary = this.library.current;

  /** Con error, `value()` lanza. */
  private readonly institution = computed(() =>
    this.session.institution.hasValue() ? this.session.institution.value()?.name : undefined,
  );
  /** Las de plataforma no tienen institución ni biblioteca. */
  protected readonly fields = computed(() => {
    const account = this.account();
    return [
      { label: 'Usuario', value: account?.username ?? '—', icon: lucideAtSign },
      { label: 'Rol', value: this.role() ?? '—', icon: lucideShieldCheck },
      ...(account?.institutionId == null
        ? []
        : [
            { label: 'Institución', value: this.institution() ?? '—', icon: lucideBuilding2 },
            {
              label: 'Biblioteca',
              value: this.currentLibrary()?.name ?? '—',
              icon: lucideLibrary,
              library: true,
            },
          ]),
    ];
  });

  protected readonly staff = resource({
    params: () => (this.librarian() ? true : undefined),
    loader: () => this.staffService.list(),
  });
  /** Si falló activar una cuenta; las demás acciones muestran el error en su diálogo. */
  protected readonly staffError = signal('');
  /** El cambio de contraseña, cerrado al entrar. */
  protected readonly passwordOpen = signal(false);

  protected readonly columns =
    'grid gap-5 @4xl/main:grid-cols-[20rem_minmax(0,1fr)] @4xl/main:items-start';
  protected readonly card = 'flex flex-col rounded-sm border border-dashed border-foreground/25';
  protected readonly heading =
    'flex h-11 shrink-0 items-center px-4 text-sm font-medium text-muted-foreground';
  /** El icono de cada dato, de color como los de la página de un visitante. */
  protected readonly fieldIcon = (tone: string) =>
    `flex size-8 shrink-0 items-center justify-center rounded-full border ${tone}`;
  protected readonly hue = hue;
  protected readonly icons = {
    account: lucideUserRound,
    activate: lucideUserCheck,
    add: lucidePlus,
    deactivate: lucideUserX,
    edit: lucidePencil,
    logout: lucideLogOut,
    more: lucideEllipsis,
    reset: lucideKeyRound,
    staff: lucideUsers,
    switch: lucideChevronsUpDown,
  };

  protected selectTheme(id: string | null | undefined) {
    const theme = THEMES.find((t) => t.id === id);
    if (theme) this.theme.select(theme.id as ThemeId);
  }

  /** Si se guardó, vuelve a pedir la lista. */
  protected openStaff(context: StaffDialogData) {
    this.staffError.set('');
    this.dialog.open(StaffDialog, { closeLabel: 'Cerrar', context }).closed$.subscribe((saved) => {
      if (saved) this.staff.reload();
    });
  }

  protected async activate(account: StaffAccount) {
    this.staffError.set('');
    try {
      await this.staffService.setActive(account.id, true);
      this.staff.reload();
    } catch {
      this.staffError.set(`No se pudo activar la cuenta de ${account.fullName}. Intenta de nuevo.`);
    }
  }

  protected async logout() {
    await this.session.logout();
    await this.router.navigateByUrl(LOGIN_PATH);
  }
}
