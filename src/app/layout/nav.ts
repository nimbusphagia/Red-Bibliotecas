/** Un enlace del menú lateral. `icon` es el SVG de @ng-icons/lucide (p. ej. `lucideHouse`). */
export interface NavItem {
  label: string;
  href: string;
  icon: string;
}

/** El menú de un área: se pasa al layout por `data.nav` en su ruta. */
export interface AreaNav {
  name: string;
  home: string;
  items: readonly NavItem[];
  /** Página de la cuenta, en el pie del menú. */
  account: string;
}
