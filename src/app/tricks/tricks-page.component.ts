import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TricksService, type Exam, type TrickSummary, type TrickVideo } from '../services/tricks.service';

type Band = 'all' | 'young' | 'middle' | 'high';
const BANDS: Array<{ id: Band; label: string; from: number; to: number }> = [
  { id: 'all', label: 'All', from: 0, to: 12 },
  { id: 'young', label: 'Grades 1–5', from: 0, to: 5 },
  { id: 'middle', label: 'Grades 6–8', from: 6, to: 8 },
  { id: 'high', label: 'Grades 9–12', from: 9, to: 12 },
];

/** Smart Tricks: browse quick methods by grade, exam and where they come from */
@Component({
  selector: 'app-tricks-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="page">
      <header class="hero">
        <h1>⚡ Smart Tricks</h1>
        <p>Quick methods from around the world (Vedic, Japanese, Singapore, Chinese and more) that work in school maths, in India and the US, and save time later in SAT, ACT and JEE. Each one shows why it works, then lets you try it.</p>
      </header>

      <nav class="filters" aria-label="Filter tricks">
        <div class="row" role="group" aria-label="Grade">
          @for (b of bands; track b.id) {
            <button type="button" class="chip" [class.on]="band() === b.id" [attr.aria-pressed]="band() === b.id" (click)="band.set(b.id)">{{ b.label }}</button>
          }
        </div>
        <div class="row" role="group" aria-label="Useful in exams">
          @for (e of exams; track e) {
            <button type="button" class="chip exam" [class.on]="exam() === e" [attr.aria-pressed]="exam() === e" (click)="exam.set(exam() === e ? null : e)">🎯 {{ e }}</button>
          }
        </div>
      </nav>

      @if (error()) {
        <p class="note" role="alert">{{ error() }}</p>
      } @else if (!all().length) {
        <p class="note">Loading tricks…</p>
      } @else {
        <p class="count" aria-live="polite">{{ shown().length }} trick{{ shown().length === 1 ? '' : 's' }}</p>
        <ul class="grid">
          @for (t of shown(); track t.id) {
            <li>
              <a class="card" [routerLink]="['/tricks', t.id]">
                <span class="origin">{{ t.flag }} {{ t.originLabel }}</span>
                <span class="name">{{ t.name }}</span>
                <span class="summary">{{ t.summary }}</span>
                <span class="tags">
                  <span class="tag">From Grade {{ t.fromGrade }}</span>
                  @for (e of t.exams; track e) { <span class="tag exam">{{ e }}</span> }
                </span>
              </a>
            </li>
          }
        </ul>
        @if (videos().length) {
          <section class="more">
            <h2>🎬 More to watch</h2>
            @for (v of videos(); track v.url) {
              <a [href]="v.url" target="_blank" rel="noopener noreferrer">▶ {{ v.title }} <span class="channel">· {{ v.channel }} (YouTube)</span></a>
            }
          </section>
        }
      }
    </main>
  `,
  styles: [`
    .page { max-width: 1040px; margin: 0 auto; padding: 16px; display: grid; gap: 16px; }
    .hero { padding: 20px; border-radius: 20px; background: linear-gradient(120deg, #4f46e5, #7c3aed); color: #fff; display: grid; gap: 8px; }
    .hero h1 { margin: 0; font-size: clamp(1.5rem, 4vw, 2rem); }
    .hero p { margin: 0; line-height: 1.5; opacity: 0.95; }
    .filters { display: grid; gap: 8px; }
    .row { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { min-height: 38px; padding: 0 12px; border-radius: 999px; border: 1px solid #c7d2fe; background: #fff; color: #3730a3; font: inherit; font-weight: 700; font-size: 0.88rem; cursor: pointer; }
    .chip.on { background: #4f46e5; color: #fff; border-color: #4f46e5; }
    .chip.exam.on { background: #b45309; border-color: #b45309; }
    .chip:focus-visible, .card:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
    .count, .note { margin: 0; color: #475569; }
    .grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); }
    .card { height: 100%; display: grid; gap: 6px; align-content: start; padding: 14px 16px; border-radius: 16px; background: #fff; border: 1px solid #e2e8f0; box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06); color: #1e293b; text-decoration: none; transition: transform 0.15s; }
    .card:hover { transform: translateY(-2px); border-color: #a5b4fc; }
    .origin { font-size: 0.8rem; font-weight: 700; color: #6d28d9; }
    .name { font-size: 1.08rem; font-weight: 900; color: #1e1b4b; }
    .summary { color: #475569; font-size: 0.93rem; line-height: 1.45; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .tag { padding: 2px 8px; border-radius: 999px; background: #eef2ff; color: #3730a3; font-size: 0.75rem; font-weight: 700; }
    .tag.exam { background: #fef3c7; color: #92400e; }
    .more { display: grid; gap: 8px; padding: 14px 16px; border-radius: 16px; background: #fef2f2; border: 1px solid #fecaca; }
    .more h2 { margin: 0; font-size: 1.05rem; color: #1e1b4b; }
    .more a { color: #b91c1c; font-weight: 800; text-decoration: none; }
    .more a:hover { text-decoration: underline; }
    .channel { color: #64748b; font-weight: 600; }
    @media (prefers-reduced-motion: reduce) { .card { transition: none; } .card:hover { transform: none; } }
  `],
})
export class TricksPageComponent implements OnInit {
  private readonly tricks = inject(TricksService);
  readonly bands = BANDS;
  readonly exams: Exam[] = ['SAT', 'ACT', 'JEE'];
  readonly all = signal<TrickSummary[]>([]);
  readonly videos = signal<TrickVideo[]>([]);
  readonly error = signal('');
  readonly band = signal<Band>('all');
  readonly exam = signal<Exam | null>(null);

  readonly shown = computed(() => {
    const band = BANDS.find((b) => b.id === this.band())!;
    return this.all().filter((t) =>
      (this.band() === 'all' || (t.fromGrade >= band.from && t.fromGrade <= band.to)) &&
      (!this.exam() || t.exams.includes(this.exam()!)));
  });

  async ngOnInit(): Promise<void> {
    try {
      const { tricks, videos } = await this.tricks.listWithVideos();
      this.all.set(tricks);
      this.videos.set(videos ?? []);
    } catch {
      this.error.set("Couldn't load the tricks. Please check your connection and try again.");
    }
  }
}
