import { Component, computed, inject, signal } from '@angular/core';
import { KidSoundsService } from '../young-learner/kid-sounds.service';

type Counter = 'red' | 'yellow' | null;

/**
 * Two ten frames (20 boxes). Tap ➕ red or ➕ yellow to drop counters in order; tap a counter to take
 * it away. A full frame says "That's 10!", which is how children learn to make ten.
 */
@Component({
  selector: 'app-ten-frame',
  standalone: true,
  template: `
    <div class="tool">
      <div class="frames">
        @for (frame of [0, 1]; track frame) {
          <div class="frame" [class.full]="frameFull(frame)" role="group" [attr.aria-label]="'Ten frame ' + (frame + 1)">
            @for (i of ten; track i) {
              <button type="button" class="cell" [attr.aria-label]="cells()[frame * 10 + i] ? 'Counter, tap to take away' : 'Empty box'"
                (click)="remove(frame * 10 + i)">
                @if (cells()[frame * 10 + i]; as colour) { <span class="dot" [class.yellow]="colour === 'yellow'"></span> }
              </button>
            }
            @if (frameFull(frame)) { <span class="ten" aria-hidden="true">That's 10! 🎉</span> }
          </div>
        }
      </div>
      <div class="controls">
        <button type="button" class="add red" (click)="add('red')">➕ red</button>
        <button type="button" class="add yellow" (click)="add('yellow')">➕ yellow</button>
        <button type="button" class="clear" (click)="clear()">↺</button>
      </div>
      <p class="total" aria-live="polite">
        <span class="red-t">{{ reds() }} red</span> + <span class="yellow-t">{{ yellows() }} yellow</span> = <strong>{{ total() }}</strong>
      </p>
    </div>
  `,
  styles: [`
    .tool { display: grid; gap: 10px; justify-items: center; }
    .frames { display: grid; gap: 10px; }
    .frame { position: relative; display: grid; grid-template-columns: repeat(5, 48px); gap: 4px; padding: 6px; border-radius: 12px; background: #1e3a8a; }
    .frame.full { box-shadow: 0 0 0 4px #fde047; }
    .cell { width: 48px; height: 48px; border: 0; border-radius: 8px; background: #fff; display: grid; place-items: center; cursor: pointer; }
    .dot { width: 34px; height: 34px; border-radius: 50%; background: #ef4444; box-shadow: inset 0 -4px 0 rgba(0,0,0,.18); animation: drop .3s cubic-bezier(.34,1.56,.64,1); }
    .dot.yellow { background: #facc15; }
    .ten { position: absolute; right: -6px; top: -14px; padding: 2px 8px; border-radius: 999px; background: #fde047; color: #713f12; font-weight: 900; font-size: .8rem; }
    .controls { display: flex; gap: 8px; }
    .add, .clear { min-height: 52px; padding: 0 16px; border: 0; border-radius: 16px; font: inherit; font-weight: 900; font-size: 1.05rem; cursor: pointer; }
    .add.red { background: #fee2e2; color: #991b1b; box-shadow: 0 4px 0 #fca5a5; }
    .add.yellow { background: #fef9c3; color: #854d0e; box-shadow: 0 4px 0 #fde047; }
    .clear { background: #e2e8f0; color: #334155; box-shadow: 0 4px 0 #cbd5e1; }
    .add:active, .clear:active { transform: translateY(3px); box-shadow: none; }
    button:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
    .total { margin: 0; font-size: 1.3rem; font-weight: 800; color: #1e293b; }
    .red-t { color: #b91c1c; } .yellow-t { color: #a16207; }
    @keyframes drop { from { transform: scale(.2) translateY(-10px); } to { transform: none; } }
    @media (prefers-reduced-motion: reduce) { .dot { animation: none; } }
    @media (max-width: 360px) { .frame { grid-template-columns: repeat(5, 40px); } .cell { width: 40px; height: 40px; } .dot { width: 28px; height: 28px; } }
  `],
})
export class TenFrameComponent {
  private readonly sounds = inject(KidSoundsService);
  readonly ten = Array.from({ length: 10 }, (_u, i) => i);
  readonly cells = signal<Counter[]>(Array(20).fill(null));
  readonly reds = computed(() => this.cells().filter((c) => c === 'red').length);
  readonly yellows = computed(() => this.cells().filter((c) => c === 'yellow').length);
  readonly total = computed(() => this.reds() + this.yellows());

  frameFull(frame: number): boolean {
    return this.cells().slice(frame * 10, frame * 10 + 10).every((c) => c !== null);
  }

  /** Fills the first empty box, so frames fill left to right, top to bottom */
  add(colour: 'red' | 'yellow'): void {
    const i = this.cells().indexOf(null);
    if (i === -1) return;
    this.cells.update((c) => c.map((v, k) => (k === i ? colour : v)));
    this.sounds.pop();
  }

  remove(i: number): void {
    if (!this.cells()[i]) return;
    this.cells.update((c) => c.map((v, k) => (k === i ? null : v)));
  }

  clear(): void {
    this.cells.set(Array(20).fill(null));
  }
}
