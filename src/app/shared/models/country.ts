import countries from 'i18n-iso-countries';
import es from 'i18n-iso-countries/langs/es.json';
import { fold } from '../utils/matching';
import type { Option } from './option';

countries.registerLocale(es);

/** El nombre del país en español; el código si no lo conoce. */
export const countryName = (code: string) => countries.getName(code, 'es') ?? code;

const countryOption = (code: string): Option<string> => ({ id: code, label: countryName(code) });

/** Los países (códigos ISO 3166-1 alfa-2) por nombre. */
const COUNTRIES = Object.keys(countries.getAlpha2Codes())
  .map(countryOption)
  .sort((a, b) => a.label.localeCompare(b.label, 'es'));

/** El país del código (vacío es ninguno). */
export const toCountry = (code: string): Option<string> | null =>
  code ? countryOption(code.toUpperCase()) : null;

/** Los países cuyo nombre o código contiene `search`, sin distinguir mayúsculas ni tildes. */
export const searchCountries = (search: string): Promise<Option<string>[]> => {
  const term = fold(search);
  return Promise.resolve(
    COUNTRIES.filter((c) => fold(c.label).includes(term) || fold(c.id) === term),
  );
};
