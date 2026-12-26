import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { QuestionRendererComponent } from '../question-renderer/question-renderer.component';
import type { PracticeWorksheetQuestion } from '../services/learning-api.service';
import { TricksService, gradeText, sameAnswer, type TrickDetail } from '../services/tricks.service';

type Phase = 'learn' | 'drill' | 'done';

/** One trick: the rule, a worked example, why it works, when not to use it, then five quick questions */
@Component({
  selector: 'app-trick-page',
  standalone: true,
  imports: [RouterLink, QuestionRendererComponent],
  template: `
    <main class="page">
      <a routerLink="/tricks" class="back">← All Smart Tricks</a>
      @if (error()) {
        <p class="note" role="alert">{{ error() }}</p>
      } @else if (trick(); as t) {
        <header class="hero">
          <span class="origin">{{ t.flag }} {{ t.originLabel }}</span>
          <h1>{{ t.name }}</h1>
          <p class="summary">{{ t.summary }}</p>
          <div class="tags">
            <span class="tag">From {{ gradeText(t.fromGrade) }}</span>
            @for (e of t.exams; track e) { <span class="tag exam">🎯 Useful in {{ e }}</span> }
          </div>
          @if (t.originNote) { <p class="origin-note">{{ t.originNote }}</p> }
        </header>

        @if (phase() === 'learn') {
          <section class="card">
            <h2>📌 The trick</h2>
            <p>{{ t.rule }}</p>
          </section>
          <section class="card example">
            <h2>✏️ Example: {{ t.example.question }}</h2>
            <ol>
              @for (s of t.example.steps; track $index) { <li>{{ s }}</li> }
            </ol>
            <p class="answer">Answer: <strong>{{ t.example.answer }}</strong></p>
          </section>
          <div class="two">
            <section class="card why">
              <h2>💡 Why it works</h2>
              <p>{{ t.why }}</p>
            </section>
            <section class="card when-not">
              <h2>⚠️ When not to use it</h2>
              <p>{{ t.whenNot }}</p>
            </section>
          </div>
          @if (t.funFact) {
            <section class="card fun-fact">
              <h2>🤔 Don't be fooled</h2>
              <p>{{ t.funFact }}</p>
            </section>
          }
          @if (t.videos?.length) {
            <section class="card videos">
              <h2>🎬 Watch it explained</h2>
              @for (v of t.videos; track v.url) {
                <a class="video" [href]="v.url" target="_blank" rel="noopener noreferrer">▶ {{ v.title }} <span class="channel">· {{ v.channel }} (YouTube{{ v.language === 'Hindi' ? ', in Hindi' : '' }})</span></a>
              }
            </section>
          }
          <button type="button" class="go" (click)="start()">⚡ Try it: {{ t.drill.length }} quick questions</button>
        }

        @if (phase() === 'drill' && current(); as q) {
          <section class="card drill" aria-live="polite">
            <div class="drill-head">
              <span>Question {{ index() + 1 }} of {{ t.drill.length }}</span>
              <span class="timer">⏱ {{ seconds() }}s</span>
            </div>
            @if (q.choices) {
              <p class="prompt">{{ q.prompt }}</p>
              <div class="choices" role="radiogroup" aria-label="Choices">
                @for (c of q.choices; track c) {
                  <button type="button" role="radio" class="choice" [attr.aria-checked]="given() === c" [class.on]="given() === c"
                    [class.right]="checked() && c === q.answer" [class.wrong]="checked() && given() === c && c !== q.answer"
                    [disabled]="checked()" (click)="given.set(c)">{{ c }}</button>
                }
              </div>
            } @else {
              <app-question-renderer [question]="asQuestion(q.prompt)" [answer]="given()" (answerChange)="given.set(asText($event))" />
            }

            @if (!checked()) {
              <button type="button" class="go" [disabled]="!given().trim()" (click)="check()">Check</button>
            } @else {
              <div class="result" [class.ok]="lastRight()">
                <p class="verdict">{{ lastRight() ? '✅ Right!' : '❌ Not quite. The answer is ' + q.answer + '.' }}</p>
                <p class="steps-title">Using the trick:</p>
                <ol class="steps">
                  @for (s of q.steps; track $index) { <li>{{ s }}</li> }
                </ol>
              </div>
              <button type="button" class="go" (click)="next()">{{ index() + 1 < t.drill.length ? 'Next →' : 'See how I did' }}</button>
            }
          </section>
        }

        @if (phase() === 'done') {
          <section class="card done">
            <p class="big">{{ right() === t.drill.length ? '🏆' : right() >= t.drill.length - 1 ? '🎉' : '💪' }}</p>
            <h2>{{ right() }} of {{ t.drill.length }} right in {{ seconds() }} seconds</h2>
            <p>{{ right() === t.drill.length ? 'Brilliant! You have this trick.' : 'Practice makes it quick. Try another five!' }}</p>
            <div class="row">
              <button type="button" class="go" (click)="again()">⚡ Five more</button>
              <a routerLink="/tricks" class="ghost">More tricks</a>
            </div>
          </section>
        }
      } @else {
        <p class="note">Loading…</p>
      }
    </main>
  `,
  styles: [`
    .page { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 14px; }
    .back { color: #4338ca; font-weight: 700; text-decoration: none; }
    .hero { padding: 18px; border-radius: 20px; background: linear-gradient(120deg, #4f46e5, #7c3aed); color: #fff; display: grid; gap: 6px; }
    .hero h1 { margin: 0; font-size: clamp(1.4rem, 4vw, 1.9rem); }
    .origin { font-weight: 800; font-size: 0.85rem; opacity: 0.95; }
    .summary { margin: 0; font-size: 1.05rem; }
    .origin-note { margin: 0; font-size: 0.85rem; opacity: 0.9; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .tag { padding: 2px 10px; border-radius: 999px; background: rgba(255, 255, 255, 0.2); font-size: 0.8rem; font-weight: 700; }
    .tag.exam { background: #fef3c7; color: #92400e; }
    .card { padding: 16px; border-radius: 16px; background: #fff; border: 1px solid #e2e8f0; display: grid; gap: 8px; }
    .card h2 { margin: 0; font-size: 1.05rem; color: #1e1b4b; }
    .card p, .card li { margin: 0; line-height: 1.55; color: #334155; }
    .card ol { margin: 0; padding-left: 1.3em; display: grid; gap: 4px; }
    .example { background: #f5f3ff; border-color: #ddd6fe; }
    .answer { font-size: 1.05rem; }
    .two { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); }
    .why { background: #ecfeff; border-color: #a5f3fc; }
    .when-not { background: #fffbeb; border-color: #fde68a; }
    .videos { background: #fef2f2; border-color: #fecaca; }
    .fun-fact { background: #f5f3ff; border-color: #ddd6fe; }
    .video { color: #b91c1c; font-weight: 800; text-decoration: none; line-height: 1.4; }
    .video:hover { text-decoration: underline; }
    .video:focus-visible { outline: 3px solid #fca5a5; outline-offset: 2px; }
    .channel { color: #64748b; font-weight: 600; }
    .go { min-height: 48px; padding: 0 20px; border: 0; border-radius: 14px; background: #4f46e5; color: #fff; font: inherit; font-weight: 800; font-size: 1rem; cursor: pointer; }
    .go:disabled { opacity: 0.5; cursor: default; }
    .ghost { display: inline-grid; place-items: center; min-height: 48px; padding: 0 20px; border-radius: 14px; border: 2px solid #c7d2fe; color: #3730a3; font-weight: 800; text-decoration: none; }
    .go:focus-visible, .ghost:focus-visible, .choice:focus-visible, .back:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
    .drill-head { display: flex; justify-content: space-between; color: #6d28d9; font-weight: 800; }
    .timer { font-variant-numeric: tabular-nums; }
    .prompt { font-size: 1.25rem; font-weight: 700; color: #1e1b4b; }
    .choices { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); }
    .choice { min-height: 52px; border-radius: 14px; border: 2px solid #c7d2fe; background: #fff; font: inherit; font-size: 1.15rem; font-weight: 800; color: #1e1b4b; cursor: pointer; }
    .choice.on { border-color: #4f46e5; background: #eef2ff; }
    .choice.right { border-color: #16a34a; background: #dcfce7; }
    .choice.wrong { border-color: #dc2626; background: #fee2e2; }
    .result { padding: 12px; border-radius: 12px; background: #fef2f2; display: grid; gap: 6px; }
    .result.ok { background: #f0fdf4; }
    .verdict { font-weight: 800; font-size: 1.05rem; }
    .steps-title { font-weight: 700; color: #475569; }
    .done { text-align: center; justify-items: center; }
    .big { font-size: 3rem; margin: 0; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
    .note { color: #475569; }
  `],
})
export class TrickPageComponent implements OnInit, OnDestroy {
  private readonly tricks = inject(TricksService);
  private readonly route = inject(ActivatedRoute);
  readonly gradeText = gradeText;

  readonly trick = signal<TrickDetail | null>(null);
  readonly error = signal('');
  readonly phase = signal<Phase>('learn');
  readonly index = signal(0);
  readonly given = signal('');
  readonly checked = signal(false);
  readonly lastRight = signal(false);
  readonly right = signal(0);
  readonly seconds = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly current = computed(() => this.trick()?.drill[this.index()] ?? null);

  private readonly destroyRef = inject(DestroyRef);
  private id = '';

  async ngOnInit(): Promise<void> {
    // The same page shows the next trick when only the address changes, so follow the id
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = params.get('id') ?? '';
      if (id === this.id) return;
      this.id = id;
      this.stopTimer();
      this.trick.set(null);
      this.error.set('');
      this.phase.set('learn');
      void this.load();
    });
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private async load(): Promise<void> {
    try {
      this.trick.set(await this.tricks.get(this.id));
    } catch {
      this.error.set("Couldn't load this trick. Please check your connection and try again.");
    }
  }

  asQuestion(prompt: string): PracticeWorksheetQuestion {
    return { id: `trick-${this.index()}`, prompt, type: 'short_text', placeholder: 'Your answer', layout: 'horizontal', metadata: {} };
  }

  asText(value: string | number | string[]): string {
    return Array.isArray(value) ? value.join(',') : String(value);
  }

  start(): void {
    this.index.set(0);
    this.right.set(0);
    this.given.set('');
    this.checked.set(false);
    this.seconds.set(0);
    this.phase.set('drill');
    this.stopTimer();
    this.timer = setInterval(() => this.seconds.update((s) => s + 1), 1000);
  }

  check(): void {
    const q = this.current();
    if (!q || !this.given().trim()) return;
    const ok = sameAnswer(this.given(), q.answer);
    this.lastRight.set(ok);
    if (ok) this.right.update((n) => n + 1);
    this.checked.set(true);
  }

  next(): void {
    const t = this.trick();
    if (!t) return;
    if (this.index() + 1 >= t.drill.length) {
      this.stopTimer();
      this.phase.set('done');
      return;
    }
    this.index.update((i) => i + 1);
    this.given.set('');
    this.checked.set(false);
  }

  /** Five new questions */
  async again(): Promise<void> {
    await this.load();
    this.start();
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
