/**
 * Los tonos de la paleta (ver `styles.css`), para dar color a datos sin un
 * significado propio (los iconos de la ficha de un libro, sus descriptores):
 * borde, fondo suave y texto. Enteros para que Tailwind los vea.
 */
export const HUES = [
  'border-hue-1/40 bg-hue-1/15 text-hue-1',
  'border-hue-2/40 bg-hue-2/15 text-hue-2',
  'border-hue-3/40 bg-hue-3/15 text-hue-3',
  'border-hue-4/40 bg-hue-4/15 text-hue-4',
  'border-hue-5/40 bg-hue-5/15 text-hue-5',
  'border-hue-6/40 bg-hue-6/15 text-hue-6',
  'border-hue-7/40 bg-hue-7/15 text-hue-7',
  'border-hue-8/40 bg-hue-8/15 text-hue-8',
  'border-hue-9/40 bg-hue-9/15 text-hue-9',
  'border-hue-10/40 bg-hue-10/15 text-hue-10',
];

/** El tono del dato `i`, dando la vuelta a la lista. */
export const hue = (i: number) => HUES[i % HUES.length];

/** Como `hue`, pero solo el borde: el fondo y el texto quedan con su color. */
export const hueBorder = (i: number) => hue(i).split(' ')[0];

/** Como `hue`, pero solo el texto, p. ej. para el envoltorio de un icono. */
export const hueText = (i: number) => hue(i).split(' ')[2];
