import { Component, computed, inject, signal } from '@angular/core';
import { KidSoundsService } from '../young-learner/kid-sounds.service';

/**
 * Base-ten blocks: tens rods and ones cubes. Ten cubes snap into a rod ("Make a ten!"), and a rod can
 * be broken back into ten cubes, so children see what carrying and borrowing really are.
 */
@Component({
  selector: 'app-base-ten',
  standalone: true,
  template: `
    <div class="tool">
      <div class="mat">
        <div class="col" role="group" aria-label="Tens">
          <p class="head">Tens</p>
          <div class="rods">
            @for (r of range(tens()); track $index) {
              <button type="button" class="rod" aria-label="A ten: tap to break into ten ones" (click)="breakTen()">
                @for (c of ten; track c) { <span></span> }
              </button>
            }
          </div>
        </div>
        <div class="col" role="group" aria-label="Ones">
          <p class="head">Ones</p>
          <div class="cubes">
            @for (o of range(ones()); track $index) { <span class="cube" aria-hidden="true"></span> }
          </div>
        </div>
      </div>
      @if (ones() >= 10) {
        <button type="button" class="snap" (click)="makeTen()">🧲 Make a ten!</button>
      }
      <div class="controls">
        <button type="button" class="add t" (click)="addTen()" [disabled]="value() + 10 > 99">➕ ten</button>
        <button type="button" class="add o" (click)="addOne()" [disabled]="value() >= 99 && ones() >= 9">➕ one</button>
        <button type="button" class="sub" (click)="takeOne()" [disabled]="value() === 0">➖ one</button>
        <button type="button" class="clear" (click)="clear()">↺</button>
      </div>
      <p class="total" aria-live="polite">{{ tens() }} tens and {{ ones() }} ones = <strong>{{ value() }}</strong></p>
    </div>
  `,
  styles: [`
    .tool { display: grid; gap: 10px; justify-items: center; }
    .mat { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: min(100%, 420px); }
    .col { min-height: 160px; padding: 8px; border-radius: 14px; background: #f8fafc; border: 2px dashed #cbd5e1; }
    .head { margin: 0 0 6px; font-weight: 900; color: #475569; text-align: center; }
    .rods { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
    .rod { display: grid; grid-template-rows: repeat(10, 11px); gap: 1px; width: 22px; padding: 0; border: 0; background: none; cursor: pointer; animation: drop .3s cubic-bezier(.34,1.56,.64,1); }
    .rod span { background: #3b82f6; border-radius: 2px; box-shadow: inset 0 -2px 0 rgba(0,0,0,.18); }
    .cubes { display: grid; grid-template-columns: repeat(5, 22px); gap: 4px; justify-content: center; }
    .cube { width: 22px; height: 22px; border-radius: 4px; background: #f59e0b; box-shadow: inset 0 -3px 0 rgba(0,0,0,.18); animation: drop .3s cubic-bezier(.34,1.56,.64,1); }
    .snap { min-height: 48px; padding: 0 18px; border: 0; border-radius: 999px; background: #fde047; color: #713f12; font: inherit; font-weight: 900; box-shadow: 0 4px 0 #ca8a04; cursor: pointer; animation: pulse 1s ease-in-out infinite; }
    .controls { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
    .add, .sub, .clear { min-height: 52px; padding: 0 14px; border: 0; border-radius: 16px; font: inherit; font-weight: 900; font-size: 1rem; cursor: pointer; }
    .add.t { background: #dbeafe; color: #1e3a8a; box-shadow: 0 4px 0 #93c5fd; }
    .add.o { background: #fef3c7; color: #92400e; box-shadow: 0 4px 0 #fcd34d; }
    .sub { background: #ffedd5; color: #9a3412; box-shadow: 0 4px 0 #fdba74; }
    .clear { background: #e2e8f0; color: #334155; box-shadow: 0 4px 0 #cbd5e1; }
    button:disabled { opacity: .45; }
    button:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
    .total { margin: 0; font-size: 1.2rem; font-weight: 800; color: #1e293b; }
    @keyframes drop { from { transform: scale(.3); } to { transform: none; } }
    @keyframes pulse { 50% { transform: scale(1.06); } }
    @media (prefers-reduced-motion: reduce) { .rod, .cube, .snap { animation: none; } }
  `],
})
export class BaseTenComponent {
  private readonly sounds = inject(KidSoundsService);
  readonly ten = Array.from({ length: 10 }, (_u, i) => i);
  readonly tens = signal(0);
  readonly ones = signal(0);
  readonly value = computed(() => this.tens() * 10 + this.ones());

  range(n: number): number[] {
    return Array.from({ length: n }, (_u, i) => i);
  }

  addTen(): void {
    if (this.value() + 10 > 99) return;
    this.tens.update((t) => t + 1);
    this.sounds.pop();
  }

  addOne(): void {
    if (this.tens() * 10 + this.ones() >= 99 && this.ones() >= 9) return;
    this.ones.update((o) => o + 1);
    this.sounds.pop();
  }

  /** Taking one away when there are no ones breaks a ten first, like borrowing */
  takeOne(): void {
    if (this.value() === 0) return;
    if (this.ones() === 0) this.breakTen();
    this.ones.update((o) => o - 1);
  }

  makeTen(): void {
    if (this.ones() < 10) return;
    this.ones.update((o) => o - 10);
    this.tens.update((t) => t + 1);
    this.sounds.cheer();
  }

  breakTen(): void {
    if (this.tens() === 0) return;
    this.tens.update((t) => t - 1);
    this.ones.update((o) => o + 10);
    this.sounds.pop();
  }

  clear(): void {
    this.tens.set(0);
    this.ones.set(0);
  }
}
