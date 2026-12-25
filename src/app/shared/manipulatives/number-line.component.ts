import { Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { KidSoundsService } from '../young-learner/kid-sounds.service';

/**
 * A number line from 0 to 20 with a frog: ➕1 and ➖1 hop it along (each hop drawn as an arc), and
 * tapping a number jumps straight there. For counting on and back, and finding missing numbers.
 */
@Component({
  selector: 'app-number-line',
  standalone: true,
  template: `
    <div class="tool">
      <div class="scroll">
        <svg [attr.viewBox]="'0 0 ' + width + ' 110'" class="line" role="group" aria-label="Number line from 0 to 20">
          <line x1="16" [attr.x2]="width - 16" y1="70" y2="70" class="axis" />
          @for (h of hops(); track $index) {
            <path [attr.d]="arc(h.from, h.to)" fill="none" [attr.stroke]="h.to > h.from ? '#16a34a' : '#ea580c'" stroke-width="3" stroke-linecap="round" />
          }
          @for (n of numbers; track n) {
            <g class="tick" (click)="jump(n)" role="button" [attr.aria-label]="'Jump to ' + n" tabindex="0" (keydown.enter)="jump(n)">
              <line [attr.x1]="x(n)" [attr.x2]="x(n)" y1="62" y2="78" class="mark" />
              <circle [attr.cx]="x(n)" cy="96" r="13" [class.here]="n === at()" class="num-bg" />
              <text [attr.x]="x(n)" y="101" text-anchor="middle" class="num" [class.here-t]="n === at()">{{ n }}</text>
            </g>
          }
          <text [attr.x]="x(at())" y="52" text-anchor="middle" class="frog">🐸</text>
        </svg>
      </div>
      <div class="controls">
        <button type="button" class="hop back" (click)="hop(-1)" [disabled]="at() <= 0">➖ 1</button>
        <button type="button" class="hop on" (click)="hop(1)" [disabled]="at() >= max">➕ 1</button>
        <button type="button" class="clear" (click)="reset()">↺</button>
      </div>
      <p class="total" aria-live="polite">🐸 is on <strong>{{ at() }}</strong>{{ moved() ? ' (' + (moved() > 0 ? moved() + ' hops on' : -moved() + ' hops back') + ' from ' + startAt() + ')' : '' }}</p>
    </div>
  `,
  styles: [`
    .tool { display: grid; gap: 10px; justify-items: center; width: 100%; }
    .scroll { width: 100%; overflow-x: auto; }
    .line { width: 100%; min-width: 560px; height: auto; display: block; }
    .axis { stroke: #1e293b; stroke-width: 3; }
    .mark { stroke: #1e293b; stroke-width: 2; }
    .tick { cursor: pointer; }
    .num-bg { fill: #f1f5f9; }
    .num-bg.here { fill: #16a34a; }
    .num { font: 700 13px system-ui, sans-serif; fill: #1e293b; pointer-events: none; }
    .num.here-t { fill: #fff; }
    .frog { font-size: 28px; transition: x .35s cubic-bezier(.34,1.56,.64,1); }
    .controls { display: flex; gap: 8px; }
    .hop, .clear { min-height: 52px; padding: 0 18px; border: 0; border-radius: 16px; font: inherit; font-weight: 900; font-size: 1.1rem; cursor: pointer; }
    .hop.on { background: #dcfce7; color: #166534; box-shadow: 0 4px 0 #86efac; }
    .hop.back { background: #ffedd5; color: #9a3412; box-shadow: 0 4px 0 #fdba74; }
    .hop:disabled { opacity: .45; }
    .clear { background: #e2e8f0; color: #334155; box-shadow: 0 4px 0 #cbd5e1; }
    .hop:active, .clear:active { transform: translateY(3px); box-shadow: none; }
    button:focus-visible, .tick:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
    .total { margin: 0; font-size: 1.15rem; font-weight: 800; color: #1e293b; text-align: center; }
    @media (prefers-reduced-motion: reduce) { .frog { transition: none; } }
  `],
})
export class NumberLineComponent {
  private readonly sounds = inject(KidSoundsService);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly start = input(0);
  readonly max = 20;
  readonly numbers = Array.from({ length: 21 }, (_u, i) => i);
  readonly width = 620;
  readonly startAt = signal(0);
  readonly at = signal(0);
  readonly hops = signal<Array<{ from: number; to: number }>>([]);
  readonly moved = computed(() => this.at() - this.startAt());

  x(n: number): number {
    return 16 + (n / this.max) * (this.width - 32);
  }

  arc(from: number, to: number): string {
    const [x1, x2] = [this.x(from), this.x(to)];
    return `M ${x1} 66 Q ${(x1 + x2) / 2} 30 ${x2} 66`;
  }

  hop(step: 1 | -1): void {
    const to = this.at() + step;
    if (to < 0 || to > this.max) return;
    this.hops.update((h) => [...h, { from: this.at(), to }]);
    this.at.set(to);
    this.sounds.twinkle(to);
    this.follow();
  }

  /** On a narrow screen the line scrolls: keep the frog in view */
  private follow(): void {
    requestAnimationFrame(() => {
      const box = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>('.scroll');
      const svg = box?.querySelector('svg');
      if (!box || !svg) return;
      const frogX = (this.x(this.at()) / this.width) * svg.getBoundingClientRect().width;
      box.scrollTo({ left: Math.max(0, frogX - box.clientWidth / 2), behavior: 'smooth' });
    });
  }

  /** Tapping a number starts counting from there */
  jump(n: number): void {
    this.startAt.set(n);
    this.at.set(n);
    this.hops.set([]);
    this.sounds.pop();
    this.follow();
  }

  reset(): void {
    this.jump(this.start());
  }
}
