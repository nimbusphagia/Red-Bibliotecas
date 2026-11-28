import {
  lucideBuilding2,
  lucideHouse,
  lucideLibraryBig,
  lucideListTree,
  lucideUsers,
} from '@ng-icons/lucide';
import type { AreaNav } from '../../layout/nav';

export const PLATFORM_NAV: AreaNav = {
  name: 'Plataforma',
  home: '/plataforma/inicio',
  items: [
    { label: 'Inicio', href: '/plataforma/inicio', icon: lucideHouse },
    { label: 'Instituciones', href: '/plataforma/instituciones', icon: lucideBuilding2 },
    { label: 'Cuentas', href: '/plataforma/cuentas', icon: lucideUsers },
    { label: 'Catálogo', href: '/plataforma/catalogo', icon: lucideLibraryBig },
    { label: 'Clasificación', href: '/plataforma/clasificacion', icon: lucideListTree },
  ],
  account: '/plataforma/cuenta',
};
