import { Component, computed, inject, input, signal } from '@angular/core';
import { KidSoundsService } from './kid-sounds.service';

export interface PictureGroup {
  emoji: string;
  count: number;
  /** The sign shown before this group: + for "1 more comes", − for "flies away" with a picture */
  sign: '' | '+' | '−';
}

// Pictures a child can count: emoji, but not dice faces (their dots are the thing to count) or arrows
const PICTURE = /\p{Extended_Pictographic}/u;
const NOT_COUNTABLE = /[⚀-⚅←-⇿]/u;

/**
 * The picture groups in a Kindergarten question ("How many puppies? 🐶🐶🐶🐶🐶 🐶🐶🐶🐶🐶", "2 fish 🐟🐟.
 * 1 more comes 🐟."), or null when there is nothing worth counting (a single 🔺 next to a word question).
 * Runs of the same picture separated only by spaces are one group; a + or "more comes" between groups
 * becomes a plus sign.
 */
export function pictureGroups(prompt: string): PictureGroup[] | null {
  const chars = [...(prompt ?? '').normalize('NFC')];
  const groups: PictureGroup[] = [];
  let between = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    // Skip emoji modifiers and joiners: they belong to the picture before them
    if (/[\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/u.test(ch)) continue;
    if (PICTURE.test(ch) && !NOT_COUNTABLE.test(ch)) {
      const last = groups.at(-1);
      if (last && last.emoji === ch && between.trim() === '') {
        last.count += 1;
      } else {
        const sign = !last ? '' : /\+|more comes|come(?:s)? along|join/i.test(between) ? '+' : /[−-]/.test(between) ? '−' : '';
        groups.push({ emoji: ch, count: 1, sign });
      }
      between = '';
    } else {
      between += ch;
    }
  }
  return groups.some((g) => g.count >= 2) ? groups : null;
}

/** The question's words without its pictures, for showing above the board */
export const withoutPictures = (prompt: string): string =>
  [...prompt].filter((ch) => !(PICTURE.test(ch) && !NOT_COUNTABLE.test(ch)) && !/[\u{FE0F}\u{200D}]/u.test(ch)).join('').replace(/\s+([.?!,])/g, '$1').replace(/\s{2,}/g, ' ').trim();

/**
 * Kindergarten counting board: the question's pictures, big, in baskets. Tapping a picture counts it:
 * it gets a number badge and Pip says the number out loud, the way a child counts with a finger.
 */
@Component({
  selector: 'app-kid-picture-board',
  standalone: true,
  template: `
    @if (groups(); as list) {
      <div class="board" role="group" aria-label="Tap the pictures to count them">
        @for (g of list; track $index; let gi = $index) {
          @if (g.sign) { <span class="sign" aria-hidden="true">{{ g.sign === '+' ? '➕' : '➖' }}</span> }
          <div class="basket">
            @for (n of range(g.count); track $index; let i = $index) {
              <button type="button" class="pic" [class.counted]="countOf(gi, i) > 0" [style.animation-delay.ms]="i * 60"
                [attr.aria-label]="countOf(gi, i) ? 'Counted ' + countOf(gi, i) : 'Tap to count'" (click)="tap(gi, i)">
                <span aria-hidden="true">{{ g.emoji }}</span>
                @if (countOf(gi, i); as c) { <span class="badge">{{ c }}</span> }
              </button>
            }
          </div>
        }
      </div>
      <div class="board-foot">
        <span class="hint">👆 Tap to count{{ counted() ? ': ' + counted() : '' }}</span>
        @if (counted()) { <button type="button" class="again" (click)="reset()">↺ Count again</button> }
      </div>
    }
  `,
  styles: [`
    .board { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px; margin: 10px 0; }
    .basket { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; max-width: 330px; padding: 12px; border-radius: 24px;
      background: linear-gradient(180deg, #fff7ed, #ffedd5); border: 4px solid #fdba74; box-shadow: 0 6px 0 #fb923c; }
    .sign { font-size: 2rem; }
    .pic { position: relative; width: 58px; height: 58px; border: 0; border-radius: 18px; background: #fff; font-size: 2.2rem; cursor: pointer;
      box-shadow: 0 3px 0 #fed7aa; animation: drop .45s cubic-bezier(.34,1.56,.64,1) both; transition: transform .15s; }
    .pic:active { transform: scale(.9); }
    .pic.counted { background: #dcfce7; box-shadow: 0 3px 0 #86efac; }
    .pic:focus-visible, .again:focus-visible { outline: 4px solid #a5b4fc; outline-offset: 2px; }
    .badge { position: absolute; top: -8px; right: -8px; min-width: 26px; height: 26px; padding: 0 6px; border-radius: 999px; background: #16a34a; color: #fff;
      font-size: .95rem; font-weight: 900; line-height: 26px; animation: badge .35s cubic-bezier(.34,1.56,.64,1); }
    .board-foot { display: flex; justify-content: center; align-items: center; gap: 12px; margin-bottom: 6px; }
    .hint { font-weight: 800; color: #9a3412; }
    .again { min-height: 40px; padding: 0 14px; border-radius: 999px; border: 2px solid #fdba74; background: #fff; color: #9a3412; font: inherit; font-weight: 800; cursor: pointer; }
    @keyframes drop { from { transform: translateY(-14px) scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
    @keyframes badge { from { transform: scale(0); } to { transform: scale(1); } }
    @media (prefers-reduced-motion: reduce) { .pic, .badge { animation: none; } }
  `],
})
export class KidPictureBoardComponent {
  private readonly sounds = inject(KidSoundsService);
  readonly prompt = input.required<string>();
  readonly groups = computed(() => pictureGroups(this.prompt()));
  /** "group:index" → the number it was counted as */
  private readonly marks = signal(new Map<string, number>());
  readonly counted = computed(() => this.marks().size);

  range(n: number): number[] {
    return Array.from({ length: n }, (_u, i) => i);
  }

  countOf(group: number, index: number): number {
    return this.marks().get(`${group}:${index}`) ?? 0;
  }

  tap(group: number, index: number): void {
    const key = `${group}:${index}`;
    if (this.marks().has(key)) return;
    const next = this.marks().size + 1;
    this.marks.update((m) => new Map(m).set(key, next));
    this.sounds.pop();
    this.say(String(next));
  }

  reset(): void {
    this.marks.set(new Map());
  }

  private say(text: string): void {
    if (this.sounds.muted() || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const words = new SpeechSynthesisUtterance(text);
    words.rate = 0.9;
    words.pitch = 1.2;
    speechSynthesis.speak(words);
  }
}
