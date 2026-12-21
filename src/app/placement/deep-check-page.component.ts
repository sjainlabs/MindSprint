import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { PracticeWorksheetQuestion } from '../services/learning-api.service';
import { DeepCheckView, PlacementError, PlacementQuestion, PlacementService, STRAND_EMOJI } from '../services/placement.service';
import { QuestionRendererComponent } from '../question-renderer/question-renderer.component';

type Stage = 'loading' | 'areas' | 'question' | 'result' | 'error';

/** How long the right/wrong note shows before the next question */
const FEEDBACK_MS = 900;

/**
 * The deeper skill check. The first check places each area of maths at one grade and assumes the
 * topics below it are known; this asks one question on each of a few of them in one area, so a gap
 * shows up now instead of when its spot-check comes round in the Daily Challenge. ?area= starts one.
 */
@Component({
  selector: 'app-deep-check-page',
  standalone: true,
  imports: [RouterLink, QuestionRendererComponent],
  styleUrls: ['../tests/test-pages.css', './placement-page.component.css'],
  template: `
    <main class="test-page placement">
      @switch (stage()) {
        @case ('loading') {
          <section class="card center" aria-busy="true"><p class="muted">Getting ready…</p></section>
        }
        @case ('error') {
          <section class="card center" role="alert">
            <p>{{ error() }}</p>
            <button type="button" class="btn primary" (click)="load()">Try again</button>
          </section>
        }
        @case ('areas') {
          <section class="card intro">
            <h1>🔎 Check a part of maths in more detail</h1>
            <p>
              Your skill check found a level in each part of maths and counted the topics below it as known.
              Pick a part and answer a few questions, one on each of those topics, to make sure.
            </p>
            <p class="muted small">About {{ questionsPerCheck }} questions, no timer. Anything you miss goes back into your practice.</p>
          </section>
          @if (view()?.areas?.length) {
            <ul class="areas">
              @for (a of view()!.areas; track a.area) {
                <li>
                  <button type="button" class="card area" [disabled]="busy()" (click)="start(a.area)">
                    <span class="tile-emoji" aria-hidden="true">{{ emoji(a.area) }}</span>
                    <span class="area-text">
                      <span class="strand-name">{{ a.area }}</span>
                      <span class="muted small">{{ a.placed }} topic{{ a.placed === 1 ? '' : 's' }} to confirm</span>
                    </span>
                    <span class="go" aria-hidden="true">▶</span>
                  </button>
                </li>
              }
            </ul>
          } @else {
            <section class="card center">
              <p>Nothing left to check: every topic your skill check counted as known has been confirmed. 🎉</p>
            </section>
          }
          <a class="link-btn" routerLink="/student/dashboard">Back to my plan</a>
        }
        @case ('question') {
          @if (check(); as c) {
            @if (c.question; as q) {
              <section class="card">
                <div class="q-top">
                  <span class="tag">{{ emoji(c.area) }} {{ c.area }}</span>
                  <span class="muted small">Question {{ c.asked + 1 }} of {{ c.total }}</span>
                </div>
                <div class="progress-bar" role="progressbar" [attr.aria-valuenow]="progress()" aria-valuemin="0" aria-valuemax="100" aria-label="Progress">
                  <div class="progress-fill" [style.width.%]="progress()"></div>
                </div>
                <app-question-renderer [question]="asRendererQuestion(q)" [answer]="answer()" (answerChange)="setAnswer($event)" (keydown.enter)="submit()" />
                @if (feedback() !== null) {
                  <p class="feedback" [class.right]="feedback()" [class.calm]="passed()" role="status">{{ feedback() ? '✓ Nice!' : passed() ? "That's OK! We'll practise it." : "Not quite. We'll practise it." }}</p>
                }
                <div class="actions row">
                  <button type="button" class="btn primary big" [disabled]="busy() || !answer().trim()" (click)="submit()">Next</button>
                  <button type="button" class="btn big" [disabled]="busy()" (click)="submit(true)">🤷 I don't know</button>
                </div>
                <button type="button" class="link-btn" [disabled]="busy()" (click)="stop()">Stop here (my answers so far still count)</button>
              </section>
            }
          }
        }
        @case ('result') {
          @if (check(); as c) {
            <section class="card center result">
              <div class="big-emoji" aria-hidden="true">{{ c.toPractise.length ? '🌱' : '🌟' }}</div>
              <h1>{{ c.area }}: {{ c.confirmed.length }} of {{ c.confirmed.length + c.toPractise.length }} confirmed</h1>
              <p>{{ c.toPractise.length ? 'The ones you missed are back in your practice, so you can learn them properly.' : 'You really do know these. Nice work!' }}</p>
            </section>
            @if (c.toPractise.length) {
              <section class="card">
                <h2>📚 Back in your practice</h2>
                <ul class="names">@for (n of c.toPractise; track n) { <li>{{ n }}</li> }</ul>
              </section>
            }
            @if (c.confirmed.length) {
              <section class="card">
                <h2>✅ Confirmed</h2>
                <ul class="names">@for (n of c.confirmed; track n) { <li>{{ n }}</li> }</ul>
              </section>
            }
            <section class="card">
              <div class="actions row">
                @if (view()?.areas?.length) {
                  <button type="button" class="btn big" (click)="stage.set('areas')">Check another part</button>
                }
                <a class="btn primary big" routerLink="/student/dashboard">Go to my plan</a>
              </div>
            </section>
          }
        }
      }
    </main>
  `,
  styles: [
    `
      .areas { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
      .area { width: 100%; display: flex; align-items: center; gap: 12px; text-align: left; border: 2px solid transparent; font: inherit; cursor: pointer; }
      .area:hover:not(:disabled) { border-color: #c7d2fe; }
      .area:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
      .area-text { flex: 1; display: grid; gap: 2px; }
      .go { color: #4338ca; font-weight: 800; }
      .names { margin: 0; padding-left: 1.1rem; display: grid; gap: 4px; color: #334155; }
    `,
  ],
})
export class DeepCheckPageComponent implements OnInit {
  private readonly api = inject(PlacementService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly questionsPerCheck = 8;
  private studentId = '';
  private shownAt = 0;

  readonly stage = signal<Stage>('loading');
  readonly error = signal('');
  readonly busy = signal(false);
  readonly view = signal<DeepCheckView | null>(null);
  readonly answer = signal('');
  readonly feedback = signal<boolean | null>(null);
  readonly passed = signal(false);

  readonly check = computed(() => this.view()?.check ?? null);
  readonly progress = computed(() => {
    const c = this.check();
    return c?.total ? Math.round((c.asked / c.total) * 100) : 0;
  });

  async ngOnInit(): Promise<void> {
    this.studentId = this.auth.getStoredStudentId() ?? '';
    if (!this.studentId) {
      await this.router.navigate(['/auth/access-code']);
      return;
    }
    await this.load();
    const area = this.route.snapshot.queryParamMap.get('area');
    if (area && this.stage() === 'areas' && this.view()?.areas.some((a) => a.area === area)) await this.start(area);
  }

  async load(): Promise<void> {
    this.stage.set('loading');
    this.error.set('');
    try {
      const v = await this.api.deepCheck(this.studentId);
      this.view.set(v);
      if (v.check?.status === 'in-progress' && v.check.question) this.showQuestion();
      else this.stage.set('areas');
    } catch (err) {
      this.fail(err);
    }
  }

  emoji(area: string): string {
    return STRAND_EMOJI[area] ?? '🧮';
  }

  asRendererQuestion(q: PlacementQuestion): PracticeWorksheetQuestion {
    return q as unknown as PracticeWorksheetQuestion;
  }

  setAnswer(value: string | number | string[]): void {
    this.answer.set(String(value));
  }

  async start(area: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      this.show(await this.api.startDeepCheck(this.studentId, area));
    } catch (err) {
      this.fail(err);
    } finally {
      this.busy.set(false);
    }
  }

  /** "I don't know" counts as a miss, so the topic goes back into practice */
  async submit(dontKnow = false): Promise<void> {
    const q = this.check()?.question;
    if (!q || this.busy() || (!dontKnow && !this.answer().trim())) return;
    this.busy.set(true);
    try {
      const v = await this.api.answerDeepCheck(this.studentId, q.id, dontKnow ? '' : this.answer().trim(), Date.now() - this.shownAt);
      this.passed.set(dontKnow);
      this.feedback.set(v.check?.lastCorrect ?? null);
      await new Promise((resolve) => setTimeout(resolve, FEEDBACK_MS));
      this.show(v);
    } catch (err) {
      // Answered on another device or tab: carry on from the current question
      if ((err as PlacementError).code === 'STALE_QUESTION') await this.load();
      else this.fail(err);
    } finally {
      this.busy.set(false);
    }
  }

  async stop(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      this.show(await this.api.stopDeepCheck(this.studentId));
    } catch (err) {
      this.fail(err);
    } finally {
      this.busy.set(false);
    }
  }

  private show(v: DeepCheckView): void {
    this.view.set(v);
    if (v.check?.status === 'in-progress' && v.check.question) this.showQuestion();
    else this.stage.set(v.check ? 'result' : 'areas');
  }

  private showQuestion(): void {
    this.answer.set('');
    this.feedback.set(null);
    this.shownAt = Date.now();
    this.stage.set('question');
  }

  private fail(err: unknown): void {
    this.error.set((err as PlacementError)?.message || 'Something went wrong. Please try again.');
    this.stage.set('error');
  }
}
