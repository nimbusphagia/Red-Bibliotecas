interface Box {
  box: string;
  label: string;
}

/** Color de error (bordes y mensajes de campos). */
export const status = {
  error: { text: 'text-accent-neg', bg: 'bg-accent-neg', border: 'border-accent-neg' },
} as const;

export type AccentLevel = 'sm' | 'md' | 'lg' | 'neg' | 'dark';

/**
 * Acentos para chips de valor (serie, reputación...), de menor a mayor
 * intensidad; `neg` es el resaltado negativo urgente y `dark` el chip oscuro
 * neutro. Los íconos usan currentColor (= label).
 */
export const accents: Record<AccentLevel, Box> = {
  sm: { box: 'bg-accent-sm', label: 'text-dark-1' },
  md: { box: 'bg-accent-md', label: 'text-dark-1' },
  lg: { box: 'bg-accent-lg', label: 'text-light-1' },
  neg: { box: 'bg-accent-neg', label: 'text-light-1' },
  dark: { box: 'bg-dark-solid', label: 'text-light-1' },
};
