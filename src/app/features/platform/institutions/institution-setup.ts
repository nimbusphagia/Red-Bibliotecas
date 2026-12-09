import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { form, FormField, minLength, required, submit } from '@angular/forms/signals';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { firstValueFrom } from 'rxjs';
import { PageHeader } from '../../../layout/page-header';
import { FieldErrors } from '../../../shared/forms/field-errors';

interface Institution {
  id: number;
  name: string;
  timeZone: string;
  active: boolean;
}

interface Library {
  id: number;
  institutionId: number;
  name: string;
  labelSchemeId: number;
}

interface LabelScheme {
  id: number;
  name: string;
  template: boolean;
}

interface Created {
  institution?: Institution;
  library?: Library;
  librarian?: { id: number; username: string };
}

// SpringLMS responde con ProblemDetail: el motivo viene en `detail`.
const errorMessage = (error: unknown) =>
  error instanceof HttpErrorResponse
    ? ((error.error as { detail?: string } | null)?.detail ?? `Error ${error.status}`)
    : 'No se pudo conectar con el servidor.';

/**
 * Alta rápida, provisional: institución + biblioteca con tejuelos Spring +
 * cuenta de bibliotecario. Si un paso falla, reintentar sigue desde ese paso
 * sin volver a crear lo que ya existe.
 */
@Component({
  selector: 'app-institution-setup',
  imports: [FieldErrors, FormField, HlmButtonImports, HlmInputImports, PageHeader],
  template: `
    <app-page-header title="Instituciones" description="Alta rápida" />

    <section aria-labelledby="new-institution">
      <h2 id="new-institution">Nueva institución</h2>
      <form novalidate (submit)="$event.preventDefault(); create()">
        <fieldset>
          <legend>Institución</legend>
          <label for="institution-name">Nombre</label>
          <input hlmInput id="institution-name" [formField]="form.institutionName" />
          <app-field-errors [field]="form.institutionName" />

          <label for="time-zone">Zona horaria</label>
          <input
            hlmInput
            id="time-zone"
            aria-describedby="time-zone-hint"
            [formField]="form.timeZone"
          />
          <p id="time-zone-hint">Formato IANA, p. ej. America/Santiago</p>
          <app-field-errors [field]="form.timeZone" />
        </fieldset>

        <fieldset>
          <legend>Biblioteca</legend>
          <label for="library-name">Nombre</label>
          <input hlmInput id="library-name" [formField]="form.libraryName" />
          <app-field-errors [field]="form.libraryName" />
          @if (spring(); as spring) {
            <p>Tejuelos: {{ spring.name }} (#{{ spring.id }})</p>
          } @else {
            <p>Tejuelos: Spring (plantilla por defecto)</p>
          }
        </fieldset>

        <fieldset>
          <legend>Bibliotecario</legend>
          <label for="username">Usuario</label>
          <input hlmInput id="username" autocomplete="off" [formField]="form.username" />
          <app-field-errors [field]="form.username" />

          <label for="full-name">Nombre completo</label>
          <input hlmInput id="full-name" [formField]="form.fullName" />
          <app-field-errors [field]="form.fullName" />

          <label for="password">Contraseña</label>
          <input
            hlmInput
            id="password"
            type="password"
            autocomplete="new-password"
            aria-describedby="password-hint"
            [formField]="form.password"
          />
          <p id="password-hint">Mínimo 8 caracteres</p>
          <app-field-errors [field]="form.password" />
        </fieldset>

        @if (formError(); as error) {
          <p role="alert">{{ error }}</p>
        }
        <button
          hlmBtn
          type="submit"
          [disabled]="form().submitting() || !!created().librarian"
          [attr.aria-busy]="form().submitting()"
        >
          {{ created().institution ? 'Reintentar' : 'Crear' }}
        </button>
      </form>
    </section>

    @if (created().institution; as inst) {
      <section aria-labelledby="created">
        <h2 id="created">Creado</h2>
        <ul>
          <li>Institución #{{ inst.id }}: {{ inst.name }}</li>
          @if (created().library; as lib) {
            <li>Biblioteca #{{ lib.id }}: {{ lib.name }} (tejuelos #{{ lib.labelSchemeId }})</li>
          }
          @if (created().librarian; as acc) {
            <li>Bibliotecario #{{ acc.id }}: {{ acc.username }}</li>
          }
        </ul>
        @if (created().librarian) {
          <button hlmBtn type="button" variant="secondary" (click)="reset()">Crear otra</button>
        }
      </section>
    }

    <section aria-labelledby="existing">
      <h2 id="existing">Existentes</h2>
      <ul>
        @for (inst of institutions(); track inst.id) {
          <li>
            #{{ inst.id }} {{ inst.name }} · {{ inst.timeZone
            }}{{ inst.active ? '' : ' · inactiva' }}
          </li>
        } @empty {
          <li>Sin instituciones.</li>
        }
      </ul>
    </section>
  `,
})
export class InstitutionSetup {
  private readonly http = inject(HttpClient);

  protected readonly institutions = signal<Institution[]>([]);
  protected readonly created = signal<Created>({});
  protected readonly formError = signal<string | null>(null);
  protected readonly spring = signal<LabelScheme | null>(null);

  private readonly model = signal({
    institutionName: '',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    libraryName: '',
    username: '',
    fullName: '',
    password: '',
  });
  protected readonly form = form(this.model, (f) => {
    required(f.institutionName, { message: 'Falta el nombre' });
    required(f.timeZone, { message: 'Falta la zona horaria' });
    required(f.libraryName, { message: 'Falta el nombre' });
    required(f.username, { message: 'Falta el usuario' });
    required(f.fullName, { message: 'Falta el nombre' });
    required(f.password, { message: 'Falta la contraseña' });
    minLength(f.password, 8, { message: 'Mínimo 8 caracteres' });
  });

  constructor() {
    void this.loadInstitutions();
    void this.loadSpring();
  }

  protected create() {
    this.formError.set(null);
    void submit(this.form, async (f) => {
      const v = f().value();
      try {
        let { institution, library } = this.created();
        institution ??= await firstValueFrom(
          this.http.post<Institution>('/api/institutions', {
            name: v.institutionName,
            timeZone: v.timeZone,
          }),
        );
        this.created.update((c) => ({ ...c, institution }));

        library ??= await firstValueFrom(
          this.http.post<Library>(`/api/institutions/${institution.id}/libraries`, {
            name: v.libraryName,
            // Sin id el backend usa la plantilla por defecto, que es Spring.
            labelSchemeId: this.spring()?.id,
          }),
        );
        this.created.update((c) => ({ ...c, library }));

        const librarian = await firstValueFrom(
          this.http.post<{ id: number; username: string }>('/api/accounts', {
            username: v.username,
            fullName: v.fullName,
            password: v.password,
            role: 'LIBRARIAN',
            institutionId: institution.id,
          }),
        );
        this.created.update((c) => ({ ...c, librarian }));
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      void this.loadInstitutions();
      return undefined;
    });
  }

  protected reset() {
    this.created.set({});
    this.form().reset();
    this.model.update((m) => ({
      ...m,
      institutionName: '',
      libraryName: '',
      username: '',
      fullName: '',
      password: '',
    }));
  }

  private async loadInstitutions() {
    try {
      this.institutions.set(
        await firstValueFrom(this.http.get<Institution[]>('/api/institutions')),
      );
    } catch {
      this.institutions.set([]);
    }
  }

  private async loadSpring() {
    try {
      const schemes = await firstValueFrom(this.http.get<LabelScheme[]>('/api/label-schemes'));
      const spring = schemes.find((s) => s.template && s.name.toLowerCase() === 'spring');
      this.spring.set(spring ?? null);
    } catch {
      // Sin la lista, el backend igual asigna Spring por defecto.
    }
  }
}
