import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { homeOf } from '../../core/auth/account';
import { Session } from '../../core/auth/session';
import { FieldErrors } from '../../shared/forms/field-errors';

/** Solo rutas internas: `//otro-sitio` o una URL completa no son un "volver". */
const isInternal = (url: string | null): url is string =>
  !!url && url.startsWith('/') && !url.startsWith('//');

const errorMessage = (error: unknown) =>
  error instanceof HttpErrorResponse && error.status === 401
    ? 'Usuario o contraseña incorrectos'
    : 'No se pudo conectar con el servidor. Intenta de nuevo.';

@Component({
  selector: 'app-login',
  imports: [FieldErrors, FormField, HlmButtonImports, HlmInputImports],
  template: `
    <main class="mx-auto mt-24 flex max-w-sm flex-col gap-4 px-4">
      <h1>Red de Bibliotecas</h1>

      @if (session.demoUnavailable()) {
        <p role="status">La demo se está preparando. Vuelve a intentarlo en un momento.</p>
        <button hlmBtn type="button" [disabled]="retrying()" (click)="retryDemo()">
          Reintentar
        </button>
      } @else {
        <p>Ingresa con tu cuenta</p>

        <form class="flex flex-col gap-2" novalidate (submit)="$event.preventDefault(); login()">
          <label for="login-username">Usuario</label>
          <input hlmInput id="login-username" autocomplete="username" [formField]="form.username" />
          <app-field-errors [field]="form.username" />

          <label for="login-password">Contraseña</label>
          <input
            hlmInput
            id="login-password"
            type="password"
            autocomplete="current-password"
            [formField]="form.password"
          />
          <app-field-errors [field]="form.password" />

          @if (formError(); as error) {
            <p role="alert">{{ error }}</p>
          }
          <button
            hlmBtn
            class="mt-2"
            type="submit"
            [disabled]="form().submitting()"
            [attr.aria-busy]="form().submitting()"
          >
            Ingresar
          </button>
        </form>
      }
    </main>
  `,
})
export class Login {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly back = inject(ActivatedRoute).snapshot.queryParamMap.get('volver');

  protected readonly formError = signal<string | null>(null);
  protected readonly retrying = signal(false);

  private readonly model = signal({ username: '', password: '' });
  protected readonly form = form(this.model, (f) => {
    required(f.username, { message: 'Ingresa tu usuario' });
    required(f.password, { message: 'Ingresa tu contraseña' });
  });

  /** Vuelve a pedir la sesión de la demo; si ya está lista, entra. */
  protected async retryDemo() {
    this.retrying.set(true);
    this.session.clear();
    const account = await this.session.restore();
    this.retrying.set(false);
    if (account) await this.router.navigateByUrl(homeOf(account));
  }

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
