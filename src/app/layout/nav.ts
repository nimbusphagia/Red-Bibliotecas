/** Un enlace del menú lateral. `icon` es el SVG de @ng-icons/lucide (p. ej. `lucideHouse`). */
export interface NavItem {
  label: string;
  /** Ruta absoluta. El ítem queda activo en ella y en sus subrutas. */
  href: string;
  icon: string;
}

/** El menú de un área: se pasa al layout por `data.nav` en su ruta. */
export interface AreaNav {
  /** Nombre del área, bajo el nombre de la app. */
  name: string;
  home: string;
  items: readonly NavItem[];
  /** Página de la cuenta, en el pie del menú. */
  account: string;
}
