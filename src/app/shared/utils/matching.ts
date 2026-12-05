import type { Option } from '../models';

/** Para buscar sin mayúsculas ni tildes. */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Las opciones cuyo nombre contiene `search`, sin distinguir mayúsculas ni tildes. */
export const matching = (options: Option[], search: string): Option[] => {
  const term = fold(search);
  return options.filter((o) => fold(o.label).includes(term));
};
