/** Una cuenta del personal (STAFF) de la institución, como la da `GET /api/accounts`. */
export interface StaffAccount {
  id: number;
  username: string;
  fullName: string;
  active: boolean;
  /** Recién creada o con la clave restablecida: la cambia al ingresar. */
  mustChangePassword: boolean;
}

/** Lo que se manda para crear una; la clave es temporal. */
export interface StaffForm {
  username: string;
  fullName: string;
  password: string;
}

/** Los mismos límites que SpringLMS. */
export const USERNAME_MAX = 100;
export const FULL_NAME_MAX = 255;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
