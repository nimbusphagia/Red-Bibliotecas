import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideDot } from '@ng-icons/lucide';

/** Un tejuelo, con sus líneas (que llegan unidas con ` / `) separadas por un punto. */
@Component({
  selector: 'app-label-text',
  imports: [NgIcon],
  host: { class: 'inline-flex items-center font-mono' },
  template: `
    @for (line of lines(); track $index; let first = $first) {
      @if (!first) {
        <ng-icon [svg]="dot" class="text-muted-foreground" aria-hidden="true" />
      }
      <span>{{ line }}</span>
    }
  `,
})
export class LabelText {
  readonly text = input.required<string | null>();

  protected readonly lines = computed(() => this.text()?.split(' / ') ?? []);
  protected readonly dot = lucideDot;
}
