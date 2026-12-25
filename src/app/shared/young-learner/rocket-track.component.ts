import { Component, computed, input } from '@angular/core';

/**
 * The K–2 worksheet's adventure track: a rocket flies from Earth towards a planet, one stop per
 * answered question, with a sparkle where it lands.
 */
@Component({
  selector: 'app-rocket-track',
  standalone: true,
  template: `
    <div class="sky" role="progressbar" [attr.aria-valuemin]="0" [attr.aria-valuemax]="total()" [attr.aria-valuenow]="done()"
      [attr.aria-label]="done() + ' of ' + total() + ' answered'">
      <span class="star s1" aria-hidden="true">✦</span><span class="star s2" aria-hidden="true">✧</span><span class="star s3" aria-hidden="true">✦</span>
      <span class="earth" aria-hidden="true">🌍</span>
      <div class="path" aria-hidden="true">
        @for (stop of stops(); track $index) {
          <span class="stop" [class.reached]="$index < done()" [style.left.%]="stop"></span>
        }
        <span class="rocket" [style.left.%]="position()">
          🚀
          @if (done() > 0) { <span class="sparkle" [attr.data-n]="done()">✨</span> }
        </span>
      </div>
      <span class="planet" [class.arrived]="done() >= total()" aria-hidden="true">🪐</span>
    </div>
  `,
  styles: [`
    .sky { position: relative; display: flex; align-items: center; gap: 8px; padding: 14px 14px; border-radius: 22px; overflow: hidden;
      background: linear-gradient(120deg, #1e1b4b, #4c1d95 55%, #7c3aed); box-shadow: inset 0 -6px 0 rgba(0,0,0,.15); }
    .star { position: absolute; color: #fde68a; font-size: .8rem; animation: twinkle 2.4s ease-in-out infinite; }
    .s1 { top: 6px; left: 22%; } .s2 { bottom: 6px; left: 55%; animation-delay: .8s; } .s3 { top: 8px; right: 18%; animation-delay: 1.5s; }
    .earth, .planet { font-size: 2rem; flex: none; z-index: 1; }
    .planet.arrived { animation: bounce .8s ease-in-out 3; }
    .path { position: relative; flex: 1; height: 44px; }
    .path::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; border-top: 3px dashed rgba(255,255,255,.35); }
    .stop { position: absolute; top: 50%; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: rgba(255,255,255,.35); transition: background .3s, transform .3s; }
    .stop.reached { background: #fde047; transform: scale(1.3); box-shadow: 0 0 10px #fde047; }
    .rocket { position: absolute; top: 50%; font-size: 2rem; transform: translate(-50%, -50%) rotate(45deg); transition: left .7s cubic-bezier(.34,1.56,.64,1); z-index: 2; }
    .sparkle { position: absolute; left: -10px; top: 14px; font-size: 1.1rem; transform: rotate(-45deg); animation: spark .7s ease-out forwards; }
    @keyframes twinkle { 50% { opacity: .2; } }
    @keyframes bounce { 50% { transform: translateY(-8px) scale(1.15); } }
    @keyframes spark { from { opacity: 1; transform: rotate(-45deg) scale(.5); } to { opacity: 0; transform: rotate(-45deg) scale(1.8); } }
    @media (prefers-reduced-motion: reduce) { .star, .planet.arrived, .sparkle { animation: none; } .rocket, .stop { transition: none; } }
  `],
})
export class RocketTrackComponent {
  readonly total = input.required<number>();
  readonly done = input.required<number>();
  /** Stops spread along the path, the last one at the planet */
  readonly stops = computed(() => Array.from({ length: this.total() }, (_u, i) => ((i + 1) / this.total()) * 100));
  readonly position = computed(() => (this.total() ? Math.min(100, (this.done() / this.total()) * 100) : 0));
}
