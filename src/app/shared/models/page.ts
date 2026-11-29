/** Una página de resultados y el total sin paginar. */
export interface Page<T> {
  items: T[];
  total: number;
}
