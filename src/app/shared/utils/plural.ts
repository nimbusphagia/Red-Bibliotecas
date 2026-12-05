/** La cifra con el nombre en singular o plural, p. ej. «1 ejemplar», «3 ejemplares». */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
