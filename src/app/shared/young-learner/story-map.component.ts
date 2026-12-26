import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { KidSoundsService } from './kid-sounds.service';
import { friendsFound, galaxyPlanets, PLANETS, roundsInWords, storyProgress } from './story-map';

const SEEN_KEY = 'mindsprint.story.';

/**
 * Pip's space adventure on the K–2 home: the planets of this galaxy with the rocket at the next one, how much
 * star fuel is left to get there, and the space friends found so far. The first visit tells the story; landing
 * on a new planet is celebrated once, out loud, with the friend who lives there.
 */
@Component({
  selector: 'app-story-map',
  standalone: true,
  template: `
    @if (progress(); as p) {
      <section class="story" aria-labelledby="story-title">
        @if (moment(); as m) {
          <div class="moment" role="status" aria-live="polite">
            <span class="moment-art" aria-hidden="true">{{ m.art }}</span>
            <p class="moment-text">{{ m.text }}</p>
            <button type="button" class="moment-go" (click)="dismiss()">{{ m.button }}</button>
          </div>
        }

        <h2 id="story-title" class="title">🚀 Pip's space adventure @if (p.galaxy > 1) { <span class="galaxy">Galaxy {{ p.galaxy }}</span> }</h2>

        <ol class="planets" #strip aria-label="Planets">
          @for (g of planets(); track g.index) {
            <li class="stop" [class.visited]="g.state === 'visited'" [class.next]="g.state === 'next'" [class.ahead]="g.state === 'ahead'"
              [attr.aria-current]="g.state === 'next' ? 'step' : null"
              [attr.aria-label]="g.planet.name + (g.state === 'visited' ? ': visited, friend ' + g.friend.name : g.state === 'next' ? ': flying here now' : ': not yet')">
              @if (g.state === 'next') { <span class="rocket" aria-hidden="true">🚀</span> }
              <span class="ball" aria-hidden="true" [style.background]="'radial-gradient(circle at 35% 30%, ' + g.planet.colors[0] + ', ' + g.planet.colors[1] + ')'">{{ g.planet.emoji }}</span>
              <span class="friend" aria-hidden="true">{{ g.state === 'visited' ? g.friend.emoji : '?' }}</span>
              <span class="name">{{ g.planet.name }}</span>
            </li>
          }
        </ol>

        <div class="fuel" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="p.fuelPercent" aria-label="Star fuel">
          <span class="fuel-fill" [style.width.%]="p.fuelPercent"></span>
        </div>
        <p class="fuel-text">⛽ {{ roundsText() }} to <b>{{ targetName() }}</b>, where {{ p.nextFriend.emoji }} {{ p.nextFriend.name }} is waiting!</p>

        @if (friends().length) {
          <p class="friends"><span class="friends-label">My space friends:</span>
            @for (f of friends(); track $index) { <span class="buddy" [class.shiny]="f.shiny" [attr.title]="f.name">{{ f.emoji }}</span> }
          </p>
        }
      </section>
    }
  `,
  styles: [`
    .story { position: relative; display: grid; gap: 10px; padding: 14px; border-radius: 24px; color: #fff;
      background: radial-gradient(circle at 15% 20%, rgba(255,255,255,.12) 0 2px, transparent 3px) 0 0 / 46px 46px,
        radial-gradient(circle at 70% 60%, rgba(255,255,255,.18) 0 1.5px, transparent 2.5px) 0 0 / 38px 38px,
        linear-gradient(160deg, #1e1b4b, #312e81 55%, #4c1d95); }
    .title { margin: 0; font-size: 1.15rem; font-weight: 900; display: flex; align-items: center; gap: 8px; }
    .galaxy { font-size: .8rem; padding: 2px 10px; border-radius: 999px; background: #fde047; color: #713f12; }
    .planets { list-style: none; margin: 0; padding: 26px 6px 6px; display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x proximity; scrollbar-width: none; }
    .planets::-webkit-scrollbar { display: none; }
    .stop { position: relative; flex: none; width: 74px; display: grid; justify-items: center; gap: 4px; scroll-snap-align: center; }
    .stop:not(:last-child)::after { content: ''; position: absolute; top: 28px; left: 62px; width: 26px; border-top: 3px dashed rgba(255,255,255,.35); }
    .stop.visited:not(:last-child)::after { border-top-color: #fde047; }
    .ball { width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; font-size: 1.7rem; box-shadow: inset -6px -8px 0 rgba(0,0,0,.18); }
    .stop.ahead .ball { filter: grayscale(.85) brightness(.7); }
    .stop.next .ball { width: 66px; height: 66px; margin-top: -5px; box-shadow: inset -6px -8px 0 rgba(0,0,0,.18), 0 0 0 4px #fde047, 0 0 22px #fde047; animation: glow 1.8s ease-in-out infinite; }
    .rocket { position: absolute; top: -26px; font-size: 1.6rem; transform: rotate(-45deg); animation: hover 1.4s ease-in-out infinite; }
    .friend { position: absolute; top: 34px; right: 2px; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: .95rem; background: #fff; color: #6d28d9; font-weight: 900; box-shadow: 0 2px 0 rgba(0,0,0,.2); }
    .stop.ahead .friend { background: rgba(255,255,255,.25); color: #fff; }
    .stop.next .friend { top: 40px; }
    .name { font-size: .72rem; font-weight: 800; text-align: center; line-height: 1.15; opacity: .95; }
    .fuel { height: 16px; border-radius: 999px; background: rgba(255,255,255,.18); overflow: hidden; }
    .fuel-fill { display: block; height: 100%; min-width: 8px; border-radius: 999px; background: linear-gradient(90deg, #fde047, #f97316); transition: width .8s cubic-bezier(.34,1.56,.64,1); }
    .fuel-text { margin: 0; font-weight: 700; line-height: 1.4; }
    .friends { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
    .friends-label { font-weight: 800; margin-right: 4px; }
    .buddy { font-size: 1.4rem; }
    .buddy.shiny { filter: drop-shadow(0 0 4px #fde047); }
    .moment { display: grid; justify-items: center; gap: 8px; padding: 14px; border-radius: 20px; text-align: center; background: #fff; color: #4c1d95; animation: pop .5s cubic-bezier(.34,1.56,.64,1); }
    .moment-art { font-size: 3rem; letter-spacing: 6px; }
    .moment-text { margin: 0; font-size: 1.15rem; font-weight: 900; line-height: 1.35; }
    .moment-go { min-height: 52px; padding: 0 26px; border: 0; border-radius: 999px; background: #22c55e; color: #fff; font: inherit; font-size: 1.15rem; font-weight: 900; box-shadow: 0 5px 0 #15803d; cursor: pointer; }
    .moment-go:focus-visible { outline: 4px solid #fde68a; outline-offset: 3px; }
    @keyframes glow { 50% { box-shadow: inset -6px -8px 0 rgba(0,0,0,.18), 0 0 0 4px #fde047, 0 0 34px #fde047; } }
    @keyframes hover { 50% { transform: rotate(-45deg) translate(3px, -4px); } }
    @keyframes pop { from { transform: scale(.7); opacity: 0; } to { transform: none; opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .stop.next .ball, .rocket, .moment { animation: none; } .fuel-fill { transition: none; } }
  `],
})
export class StoryMapComponent {
  private readonly sounds = inject(KidSoundsService);
  /** Questions answered in all (from rewards); null until known */
  readonly questionsAnswered = input<number | null>(null);
  /** 5 in Kindergarten, 10 in Grades 1–2 */
  readonly roundSize = input.required<number>();
  readonly studentId = input.required<string>();

  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');
  readonly progress = computed(() => (this.questionsAnswered() === null ? null : storyProgress(this.questionsAnswered()!, this.roundSize())));
  readonly planets = computed(() => (this.progress() ? galaxyPlanets(this.progress()!) : []));
  readonly friends = computed(() => friendsFound(this.progress()?.reached ?? 0));
  readonly targetName = computed(() => PLANETS[this.progress()?.target ?? 0].name);
  readonly roundsText = computed(() => roundsInWords(this.progress()?.roundsToGo ?? 1));

  /** The story the first time, or a landing to celebrate; null when there's nothing to say */
  readonly moment = signal<{ art: string; text: string; button: string; seen: number } | null>(null);
  private decided = false;

  constructor() {
    effect(() => {
      const p = this.progress();
      if (!p || this.decided) return;
      this.decided = true;
      const seen = this.readSeen();
      if (seen === null) {
        this.show({ art: '🐧🚀', text: "Pip's rocket runs on star fuel! Every question you answer fills it up. Let's visit every planet and make a friend on each one!", button: "Let's go!", seen: p.reached });
      } else if (p.reached > seen) {
        const planet = PLANETS[(p.reached - 1) % PLANETS.length];
        const friend = friendsFound(p.reached).at(-1) ?? { emoji: '⭐', name: 'a new friend' };
        this.show({ art: `${planet.emoji}${friend.emoji}`, text: `You landed on ${planet.name}! Say hi to ${friend.name}!`, button: 'Yay!', seen: p.reached });
        this.sounds.cheer();
      }
    });
    // Keep the planet Pip is flying to in view
    effect(() => {
      const strip = this.strip()?.nativeElement;
      this.progress();
      if (!strip) return;
      setTimeout(() => {
        const next = strip.querySelector<HTMLElement>('.stop.next');
        if (next) strip.scrollLeft = next.offsetLeft - strip.clientWidth / 2 + next.clientWidth / 2;
      });
    });
  }

  dismiss(): void {
    const m = this.moment();
    if (m) this.writeSeen(m.seen);
    this.moment.set(null);
  }

  private show(m: { art: string; text: string; button: string; seen: number }): void {
    this.moment.set(m);
    this.say(m.text);
  }

  private say(text: string): void {
    if (this.sounds.muted() || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const words = new SpeechSynthesisUtterance(text);
    words.rate = 0.95;
    words.pitch = 1.15;
    speechSynthesis.speak(words);
  }

  private readSeen(): number | null {
    try {
      const raw = localStorage.getItem(SEEN_KEY + this.studentId());
      return raw === null ? null : Number(raw) || 0;
    } catch {
      return 0;
    }
  }

  private writeSeen(reached: number): void {
    try {
      localStorage.setItem(SEEN_KEY + this.studentId(), String(reached));
    } catch {
      // Private browsing: the landing may be celebrated again next time, which is fine
    }
  }
}
