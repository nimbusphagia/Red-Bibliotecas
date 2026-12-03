import {
  afterNextRender,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  type Signal,
} from '@angular/core';

/**
 * Si la barra sticky de una página está pegada arriba (con la página ya
 * desplazada). `header` es la cabecera que la precede. Se llama al construir la página.
 */
export function stuckBar(
  header: Signal<ElementRef<HTMLElement>>,
  bar: Signal<ElementRef<HTMLElement>>,
): Signal<boolean> {
  const stuck = signal(false);
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  // Pegada = más abajo de donde la deja el flujo: justo tras la cabecera
  // (el gap de la página menos su margen superior).
  const onScroll = () => {
    const el = bar().nativeElement;
    const offset =
      parseFloat(getComputedStyle(host).rowGap) + parseFloat(getComputedStyle(el).marginTop);
    const natural = header().nativeElement.getBoundingClientRect().bottom + offset;
    stuck.set(el.getBoundingClientRect().top > natural + 1);
  };
  // El scroll lo lleva el contenedor del layout; no burbujea, así que se captura.
  const options = { capture: true, passive: true };
  afterNextRender(() => {
    document.addEventListener('scroll', onScroll, options);
    onScroll();
  });
  inject(DestroyRef).onDestroy(() => document.removeEventListener('scroll', onScroll, options));
  return stuck.asReadonly();
}
