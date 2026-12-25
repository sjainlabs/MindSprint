import { Component, effect, input, signal } from '@angular/core';
import { TenFrameComponent } from './ten-frame.component';
import { NumberLineComponent } from './number-line.component';
import { BaseTenComponent } from './base-ten.component';
import type { Tool } from './pick-tool';

/** The three hands-on tools behind tabs; starts on the one that fits the question */
@Component({
  selector: 'app-number-tools',
  standalone: true,
  imports: [TenFrameComponent, NumberLineComponent, BaseTenComponent],
  template: `
    <div class="tools">
      <div class="tabs" role="tablist" aria-label="Number tools">
        @for (t of tools; track t.id) {
          <button type="button" role="tab" [attr.aria-selected]="tool() === t.id" [class.on]="tool() === t.id" (click)="tool.set(t.id)">{{ t.label }}</button>
        }
      </div>
      @switch (tool()) {
        @case ('ten-frame') { <app-ten-frame /> }
        @case ('number-line') { <app-number-line /> }
        @case ('blocks') { <app-base-ten /> }
      }
    </div>
  `,
  styles: [`
    .tools { display: grid; gap: 12px; padding: 12px; border-radius: 20px; background: #fffbeb; border: 3px solid #fde68a; }
    .tabs { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
    .tabs button { min-height: 44px; padding: 0 14px; border-radius: 999px; border: 2px solid #fcd34d; background: #fff; color: #78350f; font: inherit; font-weight: 800; cursor: pointer; }
    .tabs button.on { background: #f59e0b; border-color: #f59e0b; color: #fff; }
    .tabs button:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
  `],
})
export class NumberToolsComponent {
  readonly start = input<Tool>('ten-frame');
  readonly tools: Array<{ id: Tool; label: string }> = [
    { id: 'ten-frame', label: '🔟 Ten frames' },
    { id: 'number-line', label: '📏 Number line' },
    { id: 'blocks', label: '🧱 Blocks' },
  ];
  readonly tool = signal<Tool>('ten-frame');

  constructor() {
    effect(() => this.tool.set(this.start()));
  }
}
