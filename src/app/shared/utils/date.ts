const DATE = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** Fecha ISO como «3 dic 2026». */
export const formatDate = (iso: string): string => DATE.format(new Date(iso));
