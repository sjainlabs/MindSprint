import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { MistakesService, type Mistake, type Notebook } from '../services/mistakes.service';
import { QuestionRendererComponent } from '../question-renderer/question-renderer.component';
import { MathTextComponent } from '../components/math-text/math-text.component';
import type { PracticeWorksheetQuestion } from '../services/learning-api.service';

type Phase = 'notebook' | 'redo' | 'done';

/**
 * The mistake notebook: every wrong answer, by topic, with how to work it out. "Redo my mistakes"
 * brings back the oldest ones; a right answer fixes a mistake, a wrong one shows the steps again.
 */
@Component({
  selector: 'app-mistakes-page',
  standalone: true,
  imports: [RouterLink, QuestionRendererComponent, MathTextComponent],
  template: `
    <main class="page">
      <header class="hero">
        <h1>📒 My mistake notebook</h1>
        <p>Every question you got wrong waits here until you get it right. Fixing mistakes is the fastest way to improve.</p>
      </header>

      @if (error()) {
        <p class="note" role="alert">{{ error() }}</p>
      } @else if (!notebook()) {
        <p class="note">Opening your notebook…</p>
      } @else if (phase() === 'notebook') {
        @if (notebook(); as nb) {
          <section class="stats">
            <div class="stat"><strong>{{ nb.open.length }}</strong><span>to fix</span></div>
            <div class="stat good"><strong>{{ nb.fixed }}</strong><span>fixed ✅</span></div>
          </section>
          @if (nb.open.length) {
            <button type="button" class="go" (click)="startRedo()">🔁 Redo my mistakes ({{ nb.session.length }})</button>
            <section class="card">
              <h2>By topic</h2>
              <ul class="topics">
                @for (t of nb.topics; track t.topicName) {
                  <li><span>{{ t.topicName }}</span><span class="count">{{ t.count }}</span></li>
                }
              </ul>
            </section>
            <section class="card">
              <h2>All mistakes</h2>
              <ul class="list">
                @for (m of nb.open; track m.id) {
                  <li>
                    <details>
                      <summary>
                        <span class="q"><app-math-text [text]="m.prompt"></app-math-text></span>
                        <span class="meta">{{ m.topicName }} · {{ day(m.at) }}</span>
                      </summary>
                      <p class="answers">You wrote <strong class="bad"><app-math-text [text]="m.yourAnswer || '(blank)'"></app-math-text></strong>. The answer is <strong class="ok"><app-math-text [text]="m.expectedAnswer"></app-math-text></strong>.</p>
                      @if (m.steps.length) {
                        <ol class="steps">@for (s of m.steps; track $index) { <li><app-math-text [text]="s"></app-math-text></li> }</ol>
                      }
                    </details>
                  </li>
                }
              </ul>
            </section>
          } @else {
            <section class="card empty">
              <p class="big">🎉</p>
              <p>{{ nb.fixed ? 'Every mistake is fixed. Brilliant!' : 'No mistakes yet. Wrong answers from worksheets and tests will appear here for you to fix.' }}</p>
              <a routerLink="/practice/hub" class="go">Practise a worksheet</a>
            </section>
          }
        }
      }

      @if (phase() === 'redo' && current(); as m) {
        <section class="card redo" aria-live="polite">
          <div class="redo-head">
            <span>Mistake {{ index() + 1 }} of {{ queue().length }}</span>
            <span class="meta">{{ m.topicName }}</span>
          </div>
          <app-question-renderer [question]="asQuestion(m)" [answer]="given()" (answerChange)="given.set(asText($event))" />
          @if (!result()) {
            <button type="button" class="go" [disabled]="!given().trim() || checking()" (click)="check(m)">{{ checking() ? 'Checking…' : 'Check' }}</button>
          } @else if (result(); as r) {
            <div class="result" [class.ok]="r.correct">
              <p class="verdict">{{ r.correct ? '✅ Fixed! That one is out of your notebook.' : '❌ Not yet. The answer is ' + r.expectedAnswer + '.' }}</p>
              @if (!r.correct && r.steps.length) {
                <p class="steps-title">How to work it out:</p>
                <ol class="steps">@for (s of r.steps; track $index) { <li><app-math-text [text]="s"></app-math-text></li> }</ol>
              }
            </div>
            <button type="button" class="go" (click)="next()">{{ index() + 1 < queue().length ? 'Next →' : 'Finish' }}</button>
          }
        </section>
      }

      @if (phase() === 'done') {
        <section class="card empty">
          <p class="big">{{ fixedNow() === queue().length ? '🏆' : '💪' }}</p>
          <h2>You fixed {{ fixedNow() }} of {{ queue().length }}</h2>
          <p>{{ fixedNow() === queue().length ? 'All fixed. Great work!' : 'The others stay in your notebook for next time.' }}</p>
          <button type="button" class="go" (click)="reload()">Back to my notebook</button>
        </section>
      }
    </main>
  `,
  styles: [`
    .page { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 14px; }
    .hero { padding: 18px; border-radius: 20px; background: linear-gradient(120deg, #0f766e, #0e7490); color: #fff; display: grid; gap: 6px; }
    .hero h1 { margin: 0; font-size: clamp(1.4rem, 4vw, 1.8rem); }
    .hero p { margin: 0; opacity: .95; line-height: 1.5; }
    .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .stat { display: grid; justify-items: center; padding: 12px; border-radius: 16px; background: #fff7ed; border: 1px solid #fed7aa; }
    .stat strong { font-size: 1.8rem; color: #9a3412; }
    .stat.good { background: #f0fdf4; border-color: #bbf7d0; }
    .stat.good strong { color: #166534; }
    .stat span { color: #475569; font-weight: 700; }
    .card { padding: 16px; border-radius: 16px; background: #fff; border: 1px solid #e2e8f0; display: grid; gap: 10px; }
    .card h2 { margin: 0; font-size: 1.05rem; color: #0f172a; }
    .topics, .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
    .topics li { display: flex; justify-content: space-between; padding: 8px 12px; border-radius: 10px; background: #f8fafc; font-weight: 600; color: #334155; }
    .count { min-width: 28px; text-align: center; border-radius: 999px; background: #fed7aa; color: #9a3412; font-weight: 800; }
    details { padding: 10px 12px; border-radius: 12px; background: #f8fafc; }
    summary { cursor: pointer; display: grid; gap: 2px; }
    .q { font-weight: 700; color: #0f172a; }
    .meta { font-size: .82rem; color: #64748b; }
    .answers { margin: 8px 0 0; color: #334155; }
    .bad { color: #b91c1c; } .ok { color: #166534; }
    .steps { margin: 6px 0 0; padding-left: 1.3em; color: #334155; display: grid; gap: 3px; }
    .go { display: inline-grid; place-items: center; min-height: 48px; padding: 0 20px; border: 0; border-radius: 14px; background: #0f766e; color: #fff; font: inherit; font-weight: 800; text-decoration: none; cursor: pointer; }
    .go:disabled { opacity: .5; }
    .go:focus-visible, summary:focus-visible { outline: 3px solid #5eead4; outline-offset: 2px; }
    .redo-head { display: flex; justify-content: space-between; font-weight: 800; color: #0f766e; }
    .result { padding: 12px; border-radius: 12px; background: #fef2f2; display: grid; gap: 6px; }
    .result.ok { background: #f0fdf4; }
    .verdict { margin: 0; font-weight: 800; }
    .steps-title { margin: 0; font-weight: 700; color: #475569; }
    .empty { text-align: center; justify-items: center; }
    .big { font-size: 2.6rem; margin: 0; }
    .note { color: #475569; }
  `],
})
export class MistakesPageComponent implements OnInit {
  private readonly mistakes = inject(MistakesService);
  private readonly auth = inject(AuthService);
  readonly notebook = signal<Notebook | null>(null);
  readonly error = signal('');
  readonly phase = signal<Phase>('notebook');
  readonly queue = signal<Mistake[]>([]);
  readonly index = signal(0);
  readonly given = signal('');
  readonly checking = signal(false);
  readonly result = signal<{ correct: boolean; expectedAnswer: string; steps: string[] } | null>(null);
  readonly fixedNow = signal(0);
  readonly current = computed(() => this.queue()[this.index()] ?? null);

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    this.phase.set('notebook');
    this.error.set('');
    const studentId = this.auth.getStoredStudentId();
    if (!studentId) {
      this.error.set('Sign in to see your notebook.');
      return;
    }
    try {
      this.notebook.set(await this.mistakes.notebook(studentId));
    } catch {
      this.error.set("Couldn't open your notebook. Please check your connection and try again.");
    }
  }

  startRedo(): void {
    const nb = this.notebook();
    if (!nb) return;
    const byId = new Map(nb.open.map((m) => [m.id, m]));
    this.queue.set(nb.session.map((id) => byId.get(id)).filter((m): m is Mistake => !!m));
    this.index.set(0);
    this.fixedNow.set(0);
    this.given.set('');
    this.result.set(null);
    this.phase.set('redo');
  }

  async check(m: Mistake): Promise<void> {
    const studentId = this.auth.getStoredStudentId();
    if (!studentId || !this.given().trim()) return;
    this.checking.set(true);
    try {
      const r = await this.mistakes.redo(studentId, m.id, this.given());
      this.result.set(r);
      if (r.correct) this.fixedNow.update((n) => n + 1);
    } catch {
      this.error.set("Couldn't check that answer. Please try again.");
    } finally {
      this.checking.set(false);
    }
  }

  next(): void {
    if (this.index() + 1 >= this.queue().length) {
      this.phase.set('done');
      return;
    }
    this.index.update((i) => i + 1);
    this.given.set('');
    this.result.set(null);
  }

  asQuestion(m: Mistake): PracticeWorksheetQuestion {
    return { id: m.id, prompt: m.prompt, type: 'short_text', placeholder: 'Your answer', layout: 'horizontal', metadata: {} };
  }

  asText(value: string | number | string[]): string {
    return Array.isArray(value) ? value.join(',') : String(value);
  }

  day(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
}
