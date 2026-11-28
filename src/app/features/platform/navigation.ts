import { LucideBuilding2, LucideHouse, LucideUserRound, LucideUsers } from '@lucide/angular';
import type { Navbar } from '../../shared/components';

export const PLATFORM_NAV: Navbar = {
  main: [
    { key: 'home', label: 'Inicio', href: '/plataforma/inicio', icon: LucideHouse },
    {
      key: 'institutions',
      label: 'Instituciones',
      href: '/plataforma/instituciones',
      icon: LucideBuilding2,
    },
    { key: 'accounts', label: 'Cuentas', href: '/plataforma/cuentas', icon: LucideUsers },
  ],
  footer: [{ key: 'account', label: 'Usuario', href: '/plataforma/cuenta', icon: LucideUserRound }],
};
