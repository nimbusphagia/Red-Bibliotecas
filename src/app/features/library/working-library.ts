import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, linkedSignal, resource } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../core/auth/session';

export interface Library {
  id: number;
  name: string;
}

/** Clave en localStorage, una por cuenta: cada usuario recuerda la suya. */
const storageKey = (accountId: number) => `library:${accountId}`;

const readStored = (accountId: number | undefined) => {
  if (accountId === undefined) return undefined;
  try {
    const id = Number(localStorage.getItem(storageKey(accountId)));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Biblioteca en la que se está trabajando, entre las activas de la
 * institución de la cuenta: libros y ejemplares se buscan solo en ella. Se
 * elige en la cabecera del menú y se recuerda en este navegador; si no hay
 * ninguna elegida (o ya no existe), es la primera.
 */
@Injectable({ providedIn: 'root' })
export class WorkingLibrary {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);

  readonly libraries = resource({
    params: () => this.session.account()?.institutionId ?? undefined,
    loader: ({ params }) =>
      firstValueFrom(
        this.http.get<Library[]>('/api/libraries', {
          params: { institutionId: params, active: true },
        }),
      ),
    defaultValue: [],
  });

  /** Las bibliotecas entre las que elegir; vacía mientras cargan o si falló. */
  readonly places = computed<readonly Library[]>(() =>
    this.libraries.hasValue() ? this.libraries.value() : [],
  );

  private readonly chosen = linkedSignal(() => readStored(this.session.account()?.id));

  /** `undefined` mientras cargan las bibliotecas o si la institución no tiene. */
  readonly current = computed<Library | undefined>(() => {
    const list = this.places();
    return list.find((l) => l.id === this.chosen()) ?? list[0];
  });

  select(id: number) {
    this.chosen.set(id);
    const accountId = this.session.account()?.id;
    if (accountId === undefined) return;
    try {
      localStorage.setItem(storageKey(accountId), String(id));
    } catch {
      // Sin almacenamiento: la elección vale solo para esta visita.
    }
  }
}
