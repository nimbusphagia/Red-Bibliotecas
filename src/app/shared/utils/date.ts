const DATE = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** Fecha ISO como «3 dic 2026». */
export const formatDate = (iso: string): string => DATE.format(new Date(iso));

const DATE_TIME = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'short' });

/** Fecha ISO con la hora, como «3 de diciembre de 2026 a las 13:42». */
export const formatDateTime = (iso: string): string => DATE_TIME.format(new Date(iso));

const LONG_DATE = new Intl.DateTimeFormat('es', { dateStyle: 'long' });

/** Fecha ISO como «3 de diciembre de 2026». */
export const formatLongDate = (iso: string): string => LONG_DATE.format(new Date(iso));
