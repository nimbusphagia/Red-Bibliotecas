import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { CHANGE_PASSWORD_PATH } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { PageHeader } from '../../layout/page-header';
import { WorkingLibrary } from './working-library';

/**
 * Cuenta (`cuenta`): la biblioteca en la que se trabaja, que acota libros y
 * ejemplares, y el enlace para cambiar la contraseña.
 */
@Component({
  selector: 'app-account-page',
  imports: [
    HlmButtonImports,
    HlmFieldImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    PageHeader,
    RouterLink,
  ],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header [title]="name()" [description]="session.account()?.username" />

    <section class="flex max-w-md flex-col gap-4 rounded-md border bg-card p-4">
      <div hlmField>
        <label hlmFieldLabel for="working-library">Biblioteca</label>
        @if (library.libraries.isLoading()) {
          <div hlmSkeleton class="h-9 w-full"></div>
        } @else if (library.libraries.error()) {
          <p role="alert" class="text-sm text-muted-foreground">
            No se pudieron cargar las bibliotecas.
            <button
              hlmBtn
              type="button"
              variant="link"
              class="h-auto p-0"
              (click)="library.libraries.reload()"
            >
              Reintentar
            </button>
          </p>
        } @else if (library.libraries.value().length) {
          <hlm-native-select
            class="w-full"
            selectId="working-library"
            [value]="library.current()?.id?.toString() ?? ''"
            (valueChange)="select($event)"
          >
            @for (l of library.libraries.value(); track l.id) {
              <option
                hlmNativeSelectOption
                [value]="l.id"
                [selected]="l.id === library.current()?.id"
              >
                {{ l.name }}
              </option>
            }
          </hlm-native-select>
          <p hlmFieldDescription>Libros y ejemplares se buscan solo en esta biblioteca.</p>
        } @else {
          <p class="text-sm text-muted-foreground">Tu institución no tiene bibliotecas activas.</p>
        }
      </div>
    </section>

    <div>
      <a hlmBtn variant="outline" [routerLink]="changePassword">Cambiar contraseña</a>
    </div>
  `,
})
export class AccountPage {
  protected readonly session = inject(Session);
  protected readonly library = inject(WorkingLibrary);

  protected readonly name = computed(() => this.session.account()?.fullName ?? 'Cuenta');
  protected readonly changePassword = CHANGE_PASSWORD_PATH;

  protected select(value: string | null | undefined) {
    const id = Number(value);
    if (Number.isInteger(id) && id > 0) this.library.select(id);
  }
}
