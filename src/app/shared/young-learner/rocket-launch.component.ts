import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { KidSoundsService } from './kid-sounds.service';

/**
 * The K–2 results celebration: the rocket blasts off, then one star pops in for every right answer
 * with a twinkle, and Pip cheers.
 */
@Component({
  selector: 'app-rocket-launch',
  standalone: true,
  template: `
    <section class="launch" role="status" aria-live="polite" [attr.aria-label]="right() + ' stars out of ' + total()">
      <div class="sky" aria-hidden="true">
        <span class="rocket" [class.go]="launched()">🚀</span>
        <span class="smoke" [class.go]="launched()">💨</span>
        <span class="pip">🐧</span>
      </div>
      <p class="title">{{ message() }}</p>
      <div class="stars" aria-hidden="true">
        @for (n of slots(); track $index) {
          <span class="star" [class.on]="$index < shown()" [class.empty]="$index >= right()">{{ $index < right() ? '⭐' : '☆' }}</span>
        }
      </div>
      <p class="count">{{ right() }} {{ right() === 1 ? 'star' : 'stars' }}!</p>
    </section>
  `,
  styles: [`
    .launch { display: grid; justify-items: center; gap: 8px; padding: 16px; border-radius: 26px; text-align: center;
      background: linear-gradient(180deg, #312e81, #7c3aed 60%, #f0abfc); color: #fff; overflow: hidden; }
    .sky { position: relative; width: 100%; height: 150px; }
    .rocket { position: absolute; left: 50%; bottom: 10px; font-size: 3.6rem; transform: translateX(-50%) rotate(-45deg); }
    .rocket.go { animation: blast 1.6s ease-in forwards; }
    .smoke { position: absolute; left: 50%; bottom: -4px; font-size: 2rem; opacity: 0; transform: translateX(-50%); }
    .smoke.go { animation: puff 1.2s ease-out forwards; }
    .pip { position: absolute; right: 12%; bottom: 6px; font-size: 2.6rem; animation: hop 1s ease-in-out infinite; }
    .title { margin: 0; font-size: 1.6rem; font-weight: 900; }
    .stars { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
    .star { font-size: 2.2rem; opacity: 0; transform: scale(.2); }
    .star.on { animation: pop .45s cubic-bezier(.34,1.56,.64,1) forwards; }
    .star.empty { filter: grayscale(1); }
    .count { margin: 0; font-size: 1.3rem; font-weight: 800; }
    @keyframes blast { 0% { transform: translateX(-50%) rotate(-45deg); } 15% { transform: translate(-48%, 4px) rotate(-45deg); } 100% { transform: translate(-50%, -260px) rotate(-45deg) scale(.6); } }
    @keyframes puff { 0% { opacity: .9; transform: translateX(-50%) scale(.6); } 100% { opacity: 0; transform: translateX(-50%) scale(2.2); } }
    @keyframes pop { to { opacity: 1; transform: scale(1); } }
    @keyframes hop { 50% { transform: translateY(-10px) rotate(-6deg); } }
    @media (prefers-reduced-motion: reduce) { .rocket.go, .smoke.go, .pip, .star.on { animation: none; } .star.on { opacity: 1; transform: none; } }
  `],
})
export class RocketLaunchComponent implements OnInit, OnDestroy {
  private readonly sounds = inject(KidSoundsService);
  readonly right = input.required<number>();
  readonly total = input.required<number>();
  readonly launched = signal(false);
  readonly shown = signal(0);
  private timers: Array<ReturnType<typeof setTimeout>> = [];

  readonly slots = computed(() => Array.from({ length: this.total() }));
  readonly message = computed(() => {
    const share = this.total() ? this.right() / this.total() : 0;
    return share === 1 ? 'Blast off! All right! 🎉' : share >= 0.7 ? 'Blast off! Super job! 🌟' : share >= 0.4 ? 'Blast off! Good try! 💪' : 'Blast off! Keep going! 🚀';
  });

  ngOnInit(): void {
    this.timers.push(setTimeout(() => { this.launched.set(true); this.sounds.whoosh(); }, 300));
    // Stars pop in one by one once the rocket is away
    for (let i = 0; i < this.total(); i++) {
      this.timers.push(setTimeout(() => {
        this.shown.set(i + 1);
        if (i < this.right()) this.sounds.twinkle(i);
      }, 1500 + i * 280));
    }
    this.timers.push(setTimeout(() => this.sounds.cheer(), 1600 + this.total() * 280));
  }

  ngOnDestroy(): void {
    this.timers.forEach(clearTimeout);
  }
}
