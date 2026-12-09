/** Roles de SpringLMS, de mayor a menor: OWNER > ADMIN > LIBRARIAN > STAFF. */
export type Role = 'OWNER' | 'ADMIN' | 'LIBRARIAN' | 'STAFF';

/** Cómo se muestra cada rol. */
export const ROLE_LABEL: Record<Role, string> = {
  OWNER: 'Propietario',
  ADMIN: 'Administrador',
  LIBRARIAN: 'Bibliotecario',
  STAFF: 'Personal',
};

/** La cuenta con sesión abierta (`GET /api/auth/me`). */
export interface Account {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  organizationId: number;
  /** Solo LIBRARIAN y STAFF: la biblioteca donde trabajan. */
  institutionId: number | null;
  mustChangePassword: boolean;
  /** La app corre como demo pública: se entra sin login y se ocultan las acciones que rechaza. */
  demo: boolean;
}

/** Cada área tiene su propio menú y sus rutas. */
export type Area = 'platform' | 'library';

/** OWNER y ADMIN ven toda la organización; el resto, su biblioteca. */
export const areaOf = (role: Role): Area =>
  role === 'OWNER' || role === 'ADMIN' ? 'platform' : 'library';

/** Inicio de cada área: los guards y los menús salen de aquí. */
export const AREA_HOME: Record<Area, string> = {
  platform: '/plataforma/inicio',
  library: '/inicio',
};

export const LOGIN_PATH = '/ingresar';
export const CHANGE_PASSWORD_PATH = '/cambiar-clave';

/** Donde aterriza la cuenta. Con clave temporal, primero tiene que cambiarla. */
export const homeOf = (account: Account) =>
  account.mustChangePassword ? CHANGE_PASSWORD_PATH : AREA_HOME[areaOf(account.role)];
