import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

/** Clave en localStorage; el script de `index.html` lee la misma. */
const STORAGE_KEY = 'theme';

/**
 * Tema claro/oscuro: la clase `dark` en `<html>` activa los tokens oscuros de
 * `styles.css`. El script de `index.html` la pone antes de que arranque
 * Angular (preferencia guardada o, si no hay, la del sistema), así que aquí
 * solo se lee ese estado inicial. Se guarda solo cuando el usuario elige.
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly isDark = signal(this.root.classList.contains('dark'));

  readonly dark = this.isDark.asReadonly();

  toggle() {
    const dark = !this.isDark();
    this.isDark.set(dark);
    this.root.classList.toggle('dark', dark);
    try {
      localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // Sin almacenamiento (modo privado, bloqueado): el cambio vale solo para esta visita.
    }
  }
}
