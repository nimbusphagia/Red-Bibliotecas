import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { CHANGE_PASSWORD_PATH } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { PageHeader } from '../../layout/page-header';

/**
 * Cuenta (`cuenta`): el enlace para cambiar la contraseña. La biblioteca en la
 * que se trabaja se cambia en la cabecera del menú.
 */
@Component({
  selector: 'app-account-page',
  imports: [HlmButtonImports, PageHeader, RouterLink],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-page-header [title]="name()" [description]="session.account()?.username" />

    <div>
      <a hlmBtn variant="outline" [routerLink]="changePassword">Cambiar contraseña</a>
    </div>
  `,
})
export class AccountPage {
  protected readonly session = inject(Session);

  protected readonly name = computed(() => this.session.account()?.fullName ?? 'Cuenta');
  protected readonly changePassword = CHANGE_PASSWORD_PATH;
}
