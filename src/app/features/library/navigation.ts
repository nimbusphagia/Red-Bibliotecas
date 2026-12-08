import {
  lucideBookUp,
  lucideClipboardClock,
  lucideHouse,
  lucideLibrary,
  lucideNotebookPen,
  lucidePackageMinus,
  lucideTags,
  lucideUsers,
} from '@ng-icons/lucide';
import { AREA_HOME } from '../../core/auth/account';
import type { AreaNav } from '../../layout/nav';
import { lucideShelvingUnit } from '../../shared/ui/icons';
import { WorkingLibrary } from './working-library';

export const LIBRARY_NAV: AreaNav = {
  name: 'Biblioteca',
  items: [
    { label: 'Inicio', href: AREA_HOME.library, icon: lucideHouse },
    {
      label: 'Libros',
      href: '/libros',
      icon: lucideLibrary,
      children: [
        { label: 'Estantería', href: '/libros/estantes', icon: lucideShelvingUnit },
        { label: 'Tejuelos', href: '/libros/tejuelos', icon: lucideTags },
      ],
    },
    {
      label: 'Préstamos',
      href: '/prestamos',
      icon: lucideNotebookPen,
      children: [
        { label: 'Nuevo', href: '/prestamos/nuevo', icon: lucideBookUp },
        { label: 'Visitantes', href: '/prestamos/visitantes', icon: lucideUsers },
      ],
    },
    {
      label: 'Movimientos',
      href: '/inventario',
      icon: lucideClipboardClock,
      children: [
        // Temporal: oculta mientras se arma la página de entrada.
        // { label: 'Entrada', href: '/inventario/entrada', icon: lucidePackagePlus }, (reimportar el icono)
        { label: 'Registrar salida', href: '/inventario/salida', icon: lucidePackageMinus },
      ],
    },
  ],
  place: WorkingLibrary,
  settings: '/configuracion',
  help: '/ayuda',
  account: '/cuenta',
};
