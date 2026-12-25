import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ExamsService, clock, type ExamResult, type StartedExam } from '../services/exams.service';
import { QuestionRendererComponent } from '../question-renderer/question-renderer.component';
import { MathTextComponent } from '../components/math-text/math-text.component';

type Phase = 'ready' | 'running' | 'confirm' | 'sending' | 'done';
const SAVE_KEY = 'mindsprint.exam.inProgress';

interface Saved {
  examId: string;
  started: StartedExam;
  startedAt: string;
  answers: Record<string, string>;
  flags: string[];
  seconds: Record<string, number>;
}

/**
 * A mock exam against the clock: a map of question numbers (answered, flagged, current), one question at
 * a time, flag for review, and auto-submit when time runs out. Progress is kept on the device so a
 * closed tab doesn't lose 70 minutes of work.
 */
@Component({
  selector: 'app-exam-take-page',
  standalone: true,
  imports: [RouterLink, QuestionRendererComponent, MathTextComponent],
  template: `
    <main class="page">
      @if (error()) {
        <p class="note" role="alert">{{ error() }}</p>
      }

      @if (phase() === 'ready') {
        <section class="card intro">
          <h1>{{ examName() }}</h1>
          <p>The clock starts when you press Start. You can move between questions, flag ones to come back to, and submit when you're done. When time runs out, it submits for you.</p>
          <button type="button" class="go" [disabled]="starting()" (click)="start()">{{ starting() ? 'Preparing your paper…' : '▶ Start' }}</button>
          <a routerLink="/exams" class="back">← All exams</a>
        </section>
      }

      @if ((phase() === 'running' || phase() === 'confirm') && started(); as s) {
        <header class="bar">
          <strong class="name">{{ s.exam.name }}</strong>
          <span class="time" [class.low]="remaining() <= 300" role="timer" [attr.aria-label]="'Time left ' + clock(remaining())">⏱ {{ clock(remaining()) }}</span>
          <button type="button" class="submit" (click)="askSubmit()">Submit</button>
        </header>

        <details class="map" [open]="mapOpen()">
          <summary (click)="$event.preventDefault(); mapOpen.set(!mapOpen())">🗺 Questions · {{ answeredCount() }} of {{ s.test.questions.length }} answered{{ flags().length ? ' · ' + flags().length + ' flagged' : '' }}</summary>
          <div class="grid">
            @for (q of s.test.questions; track q.id; let i = $index) {
              <button type="button" class="num" [class.done]="!!answers()[q.id]?.trim()" [class.flag]="flags().includes(q.id)" [class.now]="i === index()"
                [attr.aria-label]="'Question ' + (i + 1) + (answers()[q.id]?.trim() ? ', answered' : '') + (flags().includes(q.id) ? ', flagged' : '')" (click)="go(i)">{{ i + 1 }}</button>
            }
          </div>
        </details>

        @if (phase() === 'confirm') {
          <section class="card confirm" role="alertdialog" aria-labelledby="confirm-title">
            <h2 id="confirm-title">Submit your paper?</h2>
            <p>{{ unansweredText() }}{{ flags().length ? ' ' + flags().length + (flags().length === 1 ? ' is' : ' are') + ' flagged.' : '' }}</p>
            <div class="row">
              <button type="button" class="go" (click)="submit()">Submit now</button>
              <button type="button" class="ghost" (click)="phase.set('running')">Keep going</button>
            </div>
          </section>
        }

        @if (current(); as q) {
          <section class="card question">
            <div class="q-head">
              <span>Question {{ index() + 1 }} of {{ s.test.questions.length }}</span>
              <span class="section">{{ q.section }}</span>
            </div>
            <app-question-renderer [question]="q" [answer]="answers()[q.id] ?? ''" (answerChange)="setAnswer(q.id, $event)" />
            <div class="row nav">
              <button type="button" class="ghost" [disabled]="index() === 0" (click)="go(index() - 1)">← Previous</button>
              <button type="button" class="ghost flag-btn" [class.on]="flags().includes(q.id)" [attr.aria-pressed]="flags().includes(q.id)" (click)="toggleFlag(q.id)">🚩 {{ flags().includes(q.id) ? 'Flagged' : 'Flag' }}</button>
              @if (index() + 1 < s.test.questions.length) {
                <button type="button" class="go" (click)="go(index() + 1)">Next →</button>
              } @else {
                <button type="button" class="go" (click)="askSubmit()">Finish</button>
              }
            </div>
          </section>
        }
      }

      @if (phase() === 'sending') {
        <p class="note">Marking your paper…</p>
      }

      @if (phase() === 'done' && result(); as r) {
        <section class="card score">
          <p class="label">{{ r.exam.score.label }}</p>
          <p class="big">{{ r.exam.score.value }} <span>/ {{ r.exam.score.outOf }}</span></p>
          <p class="counts">✅ {{ r.exam.right }} right · ❌ {{ r.exam.wrong }} wrong · ⬜ {{ r.exam.blank }} blank</p>
          <p class="small">{{ r.exam.scoringNote }}</p>
        </section>

        <section class="card">
          <h2>By area</h2>
          @for (sec of r.exam.sections; track sec.name) {
            <div class="sec">
              <span>{{ sec.name }}</span>
              <span class="track" aria-hidden="true"><span [style.width.%]="sec.total ? (sec.right / sec.total) * 100 : 0"></span></span>
              <span class="frac">{{ sec.right }}/{{ sec.total }}</span>
            </div>
          }
        </section>

        <section class="card">
          <h2>⏱ Time</h2>
          <p>{{ clock(timeUsed()) }} used of {{ started()?.exam?.minutes }}:00 · about {{ avgSeconds() }} seconds a question.</p>
          @if (slowest().length) {
            <p class="small">Slowest: {{ slowest().join(', ') }}</p>
          }
        </section>

        @if (r.exam.weakTopics.length) {
          <section class="card">
            <h2>📉 Where you lost the most marks</h2>
            <ul class="weak">
              @for (t of r.exam.weakTopics; track t.topicId) {
                <li><span>{{ t.topicName }}</span><span class="lost">{{ t.lost }} of {{ t.total }} lost</span><a [routerLink]="['/study-guides/topic', t.topicId]">Study guide →</a></li>
              }
            </ul>
          </section>
        }

        <section class="card next">
          <p>📒 Every wrong answer is now in your <a routerLink="/mistakes">mistake notebook</a>, ready to redo.</p>
          <div class="row">
            <a routerLink="/mistakes" class="go">Redo my mistakes</a>
            <a routerLink="/exams" class="ghost">Another paper</a>
          </div>
        </section>

        <section class="card">
          <h2>Every question</h2>
          <ol class="review">
            @for (x of r.result.results; track x.questionId) {
              <li [class.right]="x.correct">
                <p class="rq"><app-math-text [text]="x.prompt"></app-math-text></p>
                <p class="ra">{{ x.correct ? '✅' : x.submittedAnswer ? '❌' : '⬜' }} Your answer: <strong>{{ x.submittedAnswer || '(blank)' }}</strong>@if (!x.correct) { · Answer: <strong>{{ x.expectedAnswer }}</strong> }</p>
                @if (!x.correct && x.steps?.length) {
                  <details><summary>How to work it out</summary><ol>@for (st of x.steps; track $index) { <li><app-math-text [text]="st"></app-math-text></li> }</ol></details>
                }
              </li>
            }
          </ol>
        </section>
      }
    </main>
  `,
  styles: [`
    .page { max-width: 820px; margin: 0 auto; padding: 12px 16px 24px; display: grid; gap: 12px; }
    .card { padding: 16px; border-radius: 16px; background: #fff; border: 1px solid #e2e8f0; display: grid; gap: 10px; }
    .card h2 { margin: 0; font-size: 1.05rem; color: #0f172a; }
    .intro h1 { margin: 0; color: #0f172a; }
    .intro p { margin: 0; color: #334155; line-height: 1.5; }
    .bar { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px; background: #0f172a; color: #fff; }
    .name { flex: 1; font-size: .95rem; }
    .time { font-variant-numeric: tabular-nums; font-weight: 800; font-size: 1.1rem; padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,.12); }
    .time.low { background: #dc2626; }
    .submit { min-height: 38px; padding: 0 14px; border: 0; border-radius: 10px; background: #22c55e; color: #052e16; font: inherit; font-weight: 800; cursor: pointer; }
    .map { border-radius: 14px; background: #fff; border: 1px solid #e2e8f0; padding: 10px 12px; }
    .map summary { cursor: pointer; font-weight: 700; color: #334155; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(42px, 1fr)); gap: 6px; margin-top: 10px; }
    .num { min-height: 40px; border-radius: 10px; border: 1px solid #cbd5e1; background: #fff; font: inherit; font-weight: 700; cursor: pointer; position: relative; }
    .num.done { background: #dbeafe; border-color: #93c5fd; }
    .num.flag::after { content: '🚩'; position: absolute; top: -8px; right: -6px; font-size: .75rem; }
    .num.now { outline: 3px solid #0f172a; }
    .q-head { display: flex; justify-content: space-between; font-weight: 800; color: #334155; }
    .section { font-weight: 600; color: #64748b; font-size: .9rem; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; }
    .nav { justify-content: space-between; }
    .go { display: inline-grid; place-items: center; min-height: 46px; padding: 0 18px; border: 0; border-radius: 12px; background: #0f172a; color: #fff; font: inherit; font-weight: 800; text-decoration: none; cursor: pointer; }
    .go:disabled { opacity: .55; }
    .ghost { display: inline-grid; place-items: center; min-height: 46px; padding: 0 16px; border-radius: 12px; border: 2px solid #cbd5e1; background: #fff; color: #0f172a; font: inherit; font-weight: 700; text-decoration: none; cursor: pointer; }
    .ghost:disabled { opacity: .45; }
    .flag-btn.on { border-color: #f97316; background: #fff7ed; }
    .go:focus-visible, .ghost:focus-visible, .num:focus-visible, .submit:focus-visible { outline: 3px solid #94a3b8; outline-offset: 2px; }
    .confirm { border-color: #fbbf24; background: #fffbeb; }
    .confirm p { margin: 0; }
    .back { color: #475569; font-weight: 700; }
    .score { text-align: center; justify-items: center; background: linear-gradient(160deg, #f8fafc, #eef2ff); }
    .label { margin: 0; font-weight: 800; color: #475569; }
    .big { margin: 0; font-size: 3rem; font-weight: 900; color: #0f172a; }
    .big span { font-size: 1.2rem; color: #64748b; }
    .counts { margin: 0; font-weight: 700; color: #334155; }
    .small { margin: 0; font-size: .88rem; color: #64748b; }
    .sec { display: grid; grid-template-columns: minmax(0, 1fr) 40% auto; gap: 10px; align-items: center; font-weight: 600; color: #334155; }
    .track { height: 10px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
    .track span { display: block; height: 100%; background: #22c55e; }
    .frac { font-variant-numeric: tabular-nums; }
    .weak { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
    .weak li { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; padding: 8px 12px; border-radius: 10px; background: #fef2f2; }
    .weak li span:first-child { flex: 1; font-weight: 700; color: #0f172a; }
    .lost { color: #b91c1c; font-weight: 700; }
    .weak a { color: #1d4ed8; font-weight: 700; }
    .next p { margin: 0; }
    .review { margin: 0; padding-left: 1.4em; display: grid; gap: 10px; }
    .review li { padding: 8px 10px; border-radius: 10px; background: #fef2f2; }
    .review li.right { background: #f0fdf4; }
    .rq, .ra { margin: 0; }
    .rq { font-weight: 700; color: #0f172a; }
    .note { color: #475569; }
    @media (max-width: 520px) { .name { display: none; } .nav .go, .nav .ghost { flex: 1; padding: 0 8px; } }
  `],
})
export class ExamTakePageComponent implements OnInit, OnDestroy {
  private readonly service = inject(ExamsService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly clock = clock;

  readonly examId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly phase = signal<Phase>('ready');
  readonly error = signal('');
  readonly starting = signal(false);
  readonly started = signal<StartedExam | null>(null);
  readonly startedAt = signal('');
  readonly index = signal(0);
  readonly answers = signal<Record<string, string>>({});
  readonly flags = signal<string[]>([]);
  readonly seconds = signal<Record<string, number>>({});
  readonly remaining = signal(0);
  readonly mapOpen = signal(false);
  readonly result = signal<ExamResult | null>(null);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly examName = computed(() => ({ 'sat-math': 'SAT Math mock', 'jee-main-maths': 'JEE Main maths mock' } as Record<string, string>)[this.examId] ?? 'Mock exam');
  readonly current = computed(() => this.started()?.test.questions[this.index()] ?? null);
  readonly answeredCount = computed(() => Object.values(this.answers()).filter((a) => a.trim()).length);
  readonly unansweredText = computed(() => {
    const left = (this.started()?.test.questions.length ?? 0) - this.answeredCount();
    return left === 0 ? 'Every question has an answer.' : left === 1 ? '1 question is unanswered.' : `${left} questions are unanswered.`;
  });
  readonly timeUsed = computed(() => Object.values(this.seconds()).reduce((sum, s) => sum + s, 0));
  readonly avgSeconds = computed(() => {
    const n = this.started()?.test.questions.length ?? 0;
    return n ? Math.round(this.timeUsed() / n) : 0;
  });
  /** The three questions that took longest, as "Q7 (3:10)" */
  readonly slowest = computed(() => {
    const qs = this.started()?.test.questions ?? [];
    return qs.map((q, i) => ({ i, s: this.seconds()[q.id] ?? 0 })).sort((a, b) => b.s - a.s).slice(0, 3).filter((x) => x.s >= 30).map((x) => `Q${x.i + 1} (${clock(x.s)})`);
  });

  ngOnInit(): void {
    // Carry on a paper left open on this device
    const saved = readSaved();
    if (saved && saved.examId === this.examId) {
      this.started.set(saved.started);
      this.startedAt.set(saved.startedAt);
      this.answers.set(saved.answers);
      this.flags.set(saved.flags);
      this.seconds.set(saved.seconds);
      this.run();
    }
  }

  ngOnDestroy(): void {
    this.stop();
  }

  async start(): Promise<void> {
    const studentId = this.auth.getStoredStudentId();
    if (!studentId) {
      this.error.set('Sign in as the student to take a paper.');
      return;
    }
    this.starting.set(true);
    this.error.set('');
    try {
      this.started.set(await this.service.start(studentId, this.examId));
      this.startedAt.set(new Date().toISOString());
      this.run();
    } catch {
      this.error.set("Couldn't prepare the paper. Please check your connection and try again.");
    } finally {
      this.starting.set(false);
    }
  }

  private run(): void {
    const s = this.started();
    if (!s) return;
    this.phase.set('running');
    const tick = () => {
      const left = s.exam.minutes * 60 - Math.floor((Date.now() - Date.parse(this.startedAt())) / 1000);
      this.remaining.set(Math.max(0, left));
      const q = this.current();
      if (q && this.phase() === 'running') this.seconds.update((m) => ({ ...m, [q.id]: (m[q.id] ?? 0) + 1 }));
      if (left <= 0) void this.submit();
      else if (left % 5 === 0) this.save();
    };
    this.stop();
    tick();
    this.timer = setInterval(tick, 1000);
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  setAnswer(id: string, value: string | number | string[]): void {
    this.answers.update((a) => ({ ...a, [id]: Array.isArray(value) ? value.join(',') : String(value) }));
    this.save();
  }

  go(i: number): void {
    const n = this.started()?.test.questions.length ?? 0;
    if (i < 0 || i >= n) return;
    this.index.set(i);
    this.mapOpen.set(false);
    window.scrollTo({ top: 0 });
  }

  toggleFlag(id: string): void {
    this.flags.update((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
    this.save();
  }

  askSubmit(): void {
    this.phase.set('confirm');
    window.scrollTo({ top: 0 });
  }

  async submit(): Promise<void> {
    const s = this.started();
    const studentId = this.auth.getStoredStudentId();
    if (!s || !studentId || this.phase() === 'sending' || this.phase() === 'done') return;
    this.stop();
    this.phase.set('sending');
    try {
      this.result.set(await this.service.submit(studentId, this.examId, s.test.testId, this.answers(), this.startedAt()));
      clearSaved();
      this.phase.set('done');
      window.scrollTo({ top: 0 });
    } catch {
      this.error.set("Couldn't submit. Your answers are saved on this device: please check your connection and try again.");
      this.phase.set('running');
      this.run();
    }
  }

  private save(): void {
    const s = this.started();
    if (!s) return;
    try {
      const saved: Saved = { examId: this.examId, started: s, startedAt: this.startedAt(), answers: this.answers(), flags: this.flags(), seconds: this.seconds() };
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    } catch {
      /* storage full or private mode */
    }
  }
}

function readSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

function clearSaved(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}
