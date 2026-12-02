import { Component, Input, computed, signal } from '@angular/core';

/** Stickers Pip gives out; the same round always gets the same one */
export const STICKERS = ['🦄', '🦁', '🐼', '🦋', '🌈', '🚀', '🐢', '🍓', '🌻', '🐬', '🦖', '🎉'] as const;

export const stickerFor = (seed: string): string => {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return STICKERS[hash % STICKERS.length];
};

/** Kindergarten reward: a big sticker from Pip the Penguin after every short round */
@Component({
  selector: 'app-kid-sticker',
  standalone: true,
  template: `
    <section class="sticker-card" role="status" aria-live="polite">
      <span class="pip" aria-hidden="true">🐧</span>
      <span class="sticker" aria-hidden="true">{{ sticker() }}</span>
      <div class="words">
        <p class="title">{{ title }}</p>
        <p class="sub">Pip gives you a {{ sticker() }} sticker!</p>
      </div>
    </section>
  `,
  styles: [
    `
      .sticker-card {
        display: flex; align-items: center; gap: 14px; padding: 16px 18px; margin: 8px 0 12px;
        border-radius: 22px; background: linear-gradient(135deg, #fef3c7, #fce7f3); border: 3px dashed #f59e0b;
      }
      .pip { font-size: 2.6rem; }
      .sticker {
        font-size: 3.4rem; width: 84px; height: 84px; display: grid; place-items: center; border-radius: 50%;
        background: #fff; box-shadow: 0 4px 0 #f59e0b; animation: pop 0.6s ease-out;
      }
      .title { margin: 0; font-size: 1.35rem; font-weight: 800; color: #7c2d12; }
      .sub { margin: 2px 0 0; color: #9a3412; font-weight: 600; }
      @keyframes pop { 0% { transform: scale(0.2) rotate(-25deg); } 70% { transform: scale(1.15) rotate(8deg); } 100% { transform: scale(1) rotate(0); } }
      @media (prefers-reduced-motion: reduce) { .sticker { animation: none; } }
    `,
  ],
})
export class KidStickerComponent {
  private readonly seedValue = signal('');
  @Input() set seed(value: string) {
    this.seedValue.set(value ?? '');
  }
  @Input() title = 'You did it! 🎉';

  readonly sticker = computed(() => stickerFor(this.seedValue() || String(Date.now())));
}
