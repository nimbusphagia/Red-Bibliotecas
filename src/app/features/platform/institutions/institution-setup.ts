import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { form, FormField, minLength, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { Button, FieldError, PageHeader, Panel, Text, TextField } from '../../../shared/components';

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
  imports: [Button, FieldError, FormField, PageHeader, Panel, Text, TextField],
  host: { class: 'flex flex-col gap-6 overflow-y-auto p-8' },
  template: `
    <app-page-header title="Instituciones" subtitle="Alta rápida" />

    <app-panel title="Nueva institución" class="max-w-xl">
      <form class="flex flex-col gap-4 p-3" novalidate (submit)="$event.preventDefault(); create()">
        <h2 appText="item">Institución</h2>
        <app-text-field label="Nombre" [formField]="form.institutionName" />
        <app-text-field
          label="Zona horaria"
          helperText="Formato IANA, p. ej. America/Santiago"
          [formField]="form.timeZone"
        />

        <h2 appText="item">Biblioteca</h2>
        <app-text-field label="Nombre" [formField]="form.libraryName" />
        <p appText="caption">Tejuelos: {{ springName() ?? 'Spring (plantilla por defecto)' }}</p>

        <h2 appText="item">Bibliotecario</h2>
        <app-text-field label="Usuario" autocomplete="off" [formField]="form.username" />
        <app-text-field label="Nombre completo" [formField]="form.fullName" />
        <app-text-field
          label="Contraseña"
          type="password"
          autocomplete="new-password"
          helperText="Mínimo 8 caracteres"
          [formField]="form.password"
        />

        <app-field-error [message]="formError()" />
        <button app-button type="submit" variant="solid" [loading]="form().submitting()">
          {{ created().institution ? 'Reintentar' : 'Crear' }}
        </button>
      </form>
    </app-panel>

    @if (created().institution; as inst) {
      <app-panel title="Creado" class="max-w-xl">
        <ul class="flex flex-col gap-1 p-3">
          <li appText="item">Institución #{{ inst.id }}: {{ inst.name }}</li>
          @if (created().library; as lib) {
            <li appText="item">
              Biblioteca #{{ lib.id }}: {{ lib.name }} (tejuelos #{{ lib.labelSchemeId }})
            </li>
          }
          @if (created().librarian; as acc) {
            <li appText="item">Bibliotecario #{{ acc.id }}: {{ acc.username }}</li>
          }
        </ul>
        @if (created().librarian) {
          <div class="p-3">
            <button app-button type="button" variant="soft" (click)="reset()">Crear otra</button>
          </div>
        }
      </app-panel>
    }

    <app-panel title="Existentes" class="max-w-xl">
      <ul class="flex flex-col gap-1 p-3">
        @for (inst of institutions(); track inst.id) {
          <li appText="item">
            #{{ inst.id }} {{ inst.name }} · {{ inst.timeZone
            }}{{ inst.active ? '' : ' · inactiva' }}
          </li>
        } @empty {
          <li appText="caption">Sin instituciones.</li>
        }
      </ul>
    </app-panel>
  `,
})
export class InstitutionSetup {
  private readonly http = inject(HttpClient);

  protected readonly institutions = signal<Institution[]>([]);
  protected readonly created = signal<Created>({});
  protected readonly formError = signal<string | null>(null);
  private readonly springId = signal<number | null>(null);
  protected readonly springName = signal<string | null>(null);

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
            labelSchemeId: this.springId(),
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
      if (spring) {
        this.springId.set(spring.id);
        this.springName.set(`${spring.name} (#${spring.id})`);
      }
    } catch {
      // Sin la lista, el backend igual asigna Spring por defecto.
    }
  }
}
