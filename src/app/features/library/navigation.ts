import {
  lucideClipboardClock,
  lucideHouse,
  lucideLayoutGrid,
  lucideLibrary,
  lucideNotebookPen,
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
        { label: 'Tejuelos', href: '/libros/tejuelos', icon: lucideTags },
        { label: 'Estantería', href: '/libros/estanteria', icon: lucideShelvingUnit },
      ],
    },
    {
      label: 'Préstamos',
      href: '/prestamos',
      icon: lucideNotebookPen,
      children: [{ label: 'Visitantes', href: '/prestamos/visitantes', icon: lucideUsers }],
    },
    { label: 'Organización', href: '/organizacion', icon: lucideLayoutGrid },
    { label: 'Inventario', href: '/inventario', icon: lucideClipboardClock },
  ],
  place: WorkingLibrary,
  settings: '/configuracion',
  help: '/ayuda',
  account: '/cuenta',
};
