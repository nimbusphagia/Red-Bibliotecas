import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

/** Clave en localStorage; el script de `index.html` lee la misma. */
const STORAGE_KEY = 'theme';

/**
 * Temas disponibles. Para añadir uno, se agrega aquí y se definen sus tokens en `styles.css` bajo
 * `:root[data-theme='<id>']`. El id de los claros termina en `-light` (así se sabe cuándo quitar la
 * clase `dark`, que activa las variantes `dark:` de Tailwind) y sus tokens llevan además
 * `color-scheme: light`.
 */
export const THEMES = [
  { id: 'catppuccin-frappe', label: 'Catppuccin Frappé' },
  { id: 'catppuccin-mocha', label: 'Catppuccin Mocha' },
  { id: 'cendre', label: 'Cendre' },
  { id: 'nord', label: 'Nord' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

/**
 * Tema de la aplicación: `data-theme` y la clase `dark` en `<html>`. El script de `index.html`
 * los pone antes de que arranque Angular (el tema guardado o, si no hay, el primero de la
 * lista), así que aquí solo se lee ese estado inicial. Se guarda solo cuando el usuario elige.
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly selected = signal<ThemeId>(
    THEMES.find(({ id }) => id === this.root.dataset['theme'])?.id ?? 'catppuccin-frappe',
  );

  readonly current = this.selected.asReadonly();

  select(id: ThemeId) {
    this.selected.set(id);
    this.root.dataset['theme'] = id;
    this.root.classList.toggle('dark', !id.endsWith('-light'));
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Sin almacenamiento (modo privado, bloqueado): el cambio vale solo para esta visita.
    }
  }
}
