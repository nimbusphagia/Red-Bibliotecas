import {
  lucideBuilding2,
  lucideHouse,
  lucideLibraryBig,
  lucideListTree,
  lucideUsers,
} from '@ng-icons/lucide';
import { AREA_HOME } from '../../core/auth/account';
import type { AreaNav } from '../../layout/nav';

export const PLATFORM_NAV: AreaNav = {
  name: 'Plataforma',
  home: AREA_HOME.platform,
  items: [
    { label: 'Inicio', href: AREA_HOME.platform, icon: lucideHouse },
    { label: 'Instituciones', href: '/plataforma/instituciones', icon: lucideBuilding2 },
    { label: 'Cuentas', href: '/plataforma/cuentas', icon: lucideUsers },
    { label: 'Catálogo', href: '/plataforma/catalogo', icon: lucideLibraryBig },
    { label: 'Clasificación', href: '/plataforma/clasificacion', icon: lucideListTree },
  ],
  settings: '/plataforma/configuracion',
  help: '/plataforma/ayuda',
  account: '/plataforma/cuenta',
};
