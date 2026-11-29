import {
  lucideClipboardClock,
  lucideHouse,
  lucideLayoutGrid,
  lucideLibraryBig,
  lucideNotebookPen,
  lucideUsers,
} from '@ng-icons/lucide';
import { AREA_HOME } from '../../core/auth/account';
import type { AreaNav } from '../../layout/nav';

export const LIBRARY_NAV: AreaNav = {
  name: 'Biblioteca',
  home: AREA_HOME.library,
  items: [
    { label: 'Inicio', href: AREA_HOME.library, icon: lucideHouse },
    { label: 'Libros', href: '/libros', icon: lucideLibraryBig },
    { label: 'Préstamos', href: '/prestamos', icon: lucideNotebookPen },
    { label: 'Visitantes', href: '/visitantes', icon: lucideUsers },
    { label: 'Organización', href: '/organizacion', icon: lucideLayoutGrid },
    { label: 'Inventario', href: '/inventario', icon: lucideClipboardClock },
  ],
  account: '/cuenta',
};
