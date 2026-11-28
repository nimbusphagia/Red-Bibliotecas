import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideLibraryBig } from '@lucide/angular';
import { homeOf } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { Button, FieldError, Icon, Panel, Text, TextField } from '../../shared/components';

/** Solo rutas internas: `//otro-sitio` o una URL completa no son un "volver". */
const isInternal = (url: string | null): url is string =>
  !!url && url.startsWith('/') && !url.startsWith('//');

const errorMessage = (error: unknown) =>
  error instanceof HttpErrorResponse && error.status === 401
    ? 'Usuario o contraseña incorrectos'
    : 'No se pudo conectar con el servidor. Intenta de nuevo.';

@Component({
  selector: 'app-login',
  imports: [Button, FieldError, FormField, Icon, Panel, Text, TextField],
  host: { class: 'flex min-h-dvh items-center justify-center p-4' },
  template: `
    <app-panel class="w-full max-w-sm">
      <div class="flex flex-col gap-6 p-3">
        <div class="flex flex-col items-center gap-2 text-center">
          <app-icon [icon]="logo" size="xl" stroke="sm" />
          <h1 appText="title">Red de Bibliotecas</h1>
          <p appText="caption">Ingresa con tu cuenta</p>
        </div>
        <form class="flex flex-col gap-4" novalidate (submit)="$event.preventDefault(); login()">
          <app-text-field label="Usuario" autocomplete="username" [formField]="form.username" />
          <app-text-field
            label="Contraseña"
            type="password"
            autocomplete="current-password"
            [formField]="form.password"
          />
          <app-field-error [message]="formError()" />
          <button
            app-button
            type="submit"
            variant="solid"
            size="lg"
            [loading]="form().submitting()"
          >
            Ingresar
          </button>
        </form>
      </div>
    </app-panel>
  `,
})
export class Login {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly back = inject(ActivatedRoute).snapshot.queryParamMap.get('volver');

  protected readonly logo = LucideLibraryBig;
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal({ username: '', password: '' });
  protected readonly form = form(this.model, (f) => {
    required(f.username, { message: 'Ingresa tu usuario' });
    required(f.password, { message: 'Ingresa tu contraseña' });
  });

  protected login() {
    this.formError.set(null);
    void submit(this.form, async (f) => {
      const { username, password } = f().value();
      try {
        const account = await this.session.login(username.trim(), password);
        // Si "volver" es de la otra área, su guard lo manda al inicio que corresponde.
        await this.router.navigateByUrl(isInternal(this.back) ? this.back : homeOf(account));
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}
