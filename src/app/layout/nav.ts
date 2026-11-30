import type { ProviderToken, Signal } from '@angular/core';

/** Un enlace del menú lateral. `icon` es el SVG de @ng-icons/lucide (p. ej. `lucideHouse`). */
export interface NavItem {
  label: string;
  href: string;
  icon: string;
  /** Subpáginas, en una lista desplegable debajo (se abre sola dentro de la sección). */
  children?: readonly NavItem[];
}

/** Un lugar en el que se trabaja, como una biblioteca. */
export interface Place {
  id: number;
  name: string;
}

/** El menú de un área: se pasa al layout por `data.nav` en su ruta. */
export interface AreaNav {
  name: string;
  home: string;
  items: readonly NavItem[];
  /**
   * Servicio con el lugar en el que se trabaja (p. ej. la biblioteca): su
   * nombre se muestra en la cabecera del menú en lugar del del área y, si hay
   * varios, ahí mismo se cambia.
   */
  place?: ProviderToken<{
    current: Signal<Place | undefined>;
    places: Signal<readonly Place[]>;
    select(id: number): void;
  }>;
  /** Configuración del área, en el pie del menú. */
  settings: string;
  /** Ayuda, en el pie del menú. */
  help: string;
  /** Página de la cuenta, en el pie del menú. */
  account: string;
}
