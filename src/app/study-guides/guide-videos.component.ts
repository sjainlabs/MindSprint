import { Component, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

export interface GuideVideo {
  title: string;
  channel: string;
  url: string;
  note: string;
}

const idOf = (url: string): string | null => url.match(/[?&]v=([A-Za-z0-9_-]{11})/)?.[1] ?? null;

/**
 * Short videos that teach the same idea. Each shows as a card; YouTube loads only when the child
 * taps play (privacy-enhanced youtube-nocookie player, related videos kept to the same channel).
 */
@Component({
  selector: 'app-guide-videos',
  standalone: true,
  template: `
    <ul class="videos">
      @for (v of items(); track v.id) {
        <li class="video">
          @if (playing() === v.id) {
            <div class="frame">
              <iframe [src]="embed(v.id)" [title]="v.title" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>
            </div>
          } @else {
            <button type="button" class="play" (click)="playing.set(v.id)" [attr.aria-label]="'Play video: ' + v.title">
              <span class="icon" aria-hidden="true">▶</span>
              <span class="text">
                <span class="title" translate="no">{{ v.title }}</span>
                <span class="meta">{{ v.channel }} · {{ v.note }}</span>
              </span>
            </button>
          }
          <a class="open" [href]="v.url" target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a>
        </li>
      }
    </ul>
    <p class="hint">Watch together. Videos play on YouTube.</p>
  `,
  styles: [
    `
      .videos { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
      .video { display: grid; gap: 4px; }
      .play { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; border: 2px solid #e2e8f0; border-radius: 14px; background: #fff; padding: 10px 12px; cursor: pointer; font: inherit; min-height: 56px; }
      .play:hover { border-color: #a5b4fc; background: #eef2ff; }
      .play:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .icon { flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: #dc2626; color: #fff; font-size: 1rem; }
      .text { display: grid; gap: 2px; min-width: 0; }
      .title { font-weight: 700; color: #0f172a; overflow-wrap: anywhere; }
      .meta { font-size: 0.85rem; color: #475569; }
      .frame { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: 14px; overflow: hidden; background: #000; }
      .frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
      .open { justify-self: end; font-size: 0.8rem; color: #4f46e5; }
      .hint { margin: 8px 0 0; font-size: 0.85rem; color: #64748b; }
    `,
  ],
})
export class GuideVideosComponent {
  private readonly sanitizer = inject(DomSanitizer);
  readonly videos = input<GuideVideo[]>([]);
  readonly playing = signal<string | null>(null);

  readonly items = computed(() =>
    this.videos().flatMap((v) => {
      const id = idOf(v.url);
      return id ? [{ ...v, id }] : [];
    }),
  );

  private readonly embeds = new Map<string, SafeResourceUrl>();
  /** Only ever a youtube-nocookie address built from a checked 11-character id */
  embed(id: string): SafeResourceUrl {
    let url = this.embeds.get(id);
    if (!url) {
      url = this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1`);
      this.embeds.set(id, url);
    }
    return url;
  }
}
