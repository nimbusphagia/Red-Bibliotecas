import { Component, computed, effect, inject, signal } from '@angular/core';
import { Activity } from '../core/activity';

/** Las esperas cortas no la muestran: solo parpadearía. */
const SHOW_AFTER_MS = 200;
/** Render gratis duerme el backend sin uso y tarda hasta un minuto en despertarlo. */
const SLOW_AFTER_MS = 5000;

/**
 * Barra fina arriba de todo mientras la app espera, para que no parezca congelada.
 * Si la espera se alarga, avisa que el servidor puede estar despertando.
 */
@Component({
  selector: 'app-progress-bar',
  host: { class: 'pointer-events-none fixed inset-x-0 top-0 z-100' },
  template: `
    @if (shown()) {
      <div
        role="progressbar"
        aria-label="Cargando"
        class="progress-track relative h-0.5 overflow-hidden bg-primary/20"
      >
        <div class="progress-bar absolute inset-y-0 w-1/3 bg-primary"></div>
      </div>
    }
    <p role="status" class="flex justify-center px-4 pt-3">
      @if (slow()) {
        <span
          class="rounded-md bg-popover px-3 py-1.5 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10"
        >
          El servidor está tardando en responder; si estuvo inactivo, puede tardar hasta un minuto
          en despertar.
        </span>
      }
    </p>
  `,
  styles: `
    .progress-bar {
      animation: progress 1.2s ease-in-out infinite;
    }
    @keyframes progress {
      from {
        left: -33%;
      }
      to {
        left: 100%;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .progress-bar {
        animation: none;
        inset-inline: 0;
        width: auto;
        opacity: 0.6;
      }
    }
  `,
})
export class ProgressBar {
  private readonly busy = inject(Activity).busy;
  private readonly waited = signal(0);

  protected readonly shown = computed(() => this.waited() >= SHOW_AFTER_MS);
  protected readonly slow = computed(() => this.waited() >= SLOW_AFTER_MS);

  constructor() {
    // Cuánto lleva esperando: una llamada que empieza justo al terminar otra sigue la misma espera.
    effect((onCleanup) => {
      if (!this.busy()) return this.waited.set(0);
      const timers = [SHOW_AFTER_MS, SLOW_AFTER_MS].map((ms) =>
        setTimeout(() => this.waited.set(ms), ms),
      );
      onCleanup(() => timers.forEach(clearTimeout));
    });
  }
}
