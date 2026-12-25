import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExamsService, type ExamInfo } from '../services/exams.service';

/** Exam practice: pick a mock paper */
@Component({
  selector: 'app-exams-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="page">
      <header class="hero">
        <h1>🎓 Exam practice</h1>
        <p>Full mock papers in the real exam's shape, against the clock. You get a score, the topics that cost you marks, and every wrong answer goes to your mistake notebook.</p>
      </header>
      @if (error()) {
        <p class="note" role="alert">{{ error() }}</p>
      } @else if (!exams().length) {
        <p class="note">Loading…</p>
      }
      @for (e of exams(); track e.id) {
        <section class="card">
          <div class="head"><span class="flag" aria-hidden="true">{{ e.flag }}</span><div><h2>{{ e.name }}</h2><p class="who">{{ e.forWho }}</p></div></div>
          <p class="facts"><strong>{{ e.questions }} questions</strong> · <strong>{{ e.minutes }} minutes</strong> · {{ e.sections.join(', ') }}</p>
          <p class="small">{{ e.formatNote }}</p>
          <p class="small">{{ e.scoringNote }}</p>
          <a class="go" [routerLink]="['/exams', e.id]">Start the {{ e.minutes }}-minute paper →</a>
        </section>
      }
    </main>
  `,
  styles: [`
    .page { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 14px; }
    .hero { padding: 18px; border-radius: 20px; background: linear-gradient(120deg, #1e293b, #334155); color: #fff; display: grid; gap: 6px; }
    .hero h1 { margin: 0; font-size: clamp(1.4rem, 4vw, 1.8rem); }
    .hero p { margin: 0; opacity: .92; line-height: 1.5; }
    .card { padding: 16px; border-radius: 16px; background: #fff; border: 1px solid #e2e8f0; display: grid; gap: 8px; }
    .head { display: flex; gap: 12px; align-items: center; }
    .flag { font-size: 2rem; }
    h2 { margin: 0; font-size: 1.15rem; color: #0f172a; }
    .who { margin: 0; color: #64748b; font-weight: 600; }
    .facts { margin: 0; color: #334155; }
    .small { margin: 0; color: #475569; font-size: .9rem; line-height: 1.45; }
    .go { justify-self: start; display: inline-grid; place-items: center; min-height: 46px; padding: 0 18px; border-radius: 12px; background: #0f172a; color: #fff; font-weight: 800; text-decoration: none; }
    .go:focus-visible { outline: 3px solid #94a3b8; outline-offset: 2px; }
    .note { color: #475569; }
  `],
})
export class ExamsPageComponent implements OnInit {
  private readonly service = inject(ExamsService);
  readonly exams = signal<ExamInfo[]>([]);
  readonly error = signal('');

  async ngOnInit(): Promise<void> {
    try {
      this.exams.set(await this.service.list());
    } catch {
      this.error.set("Couldn't load the exams. Please check your connection and try again.");
    }
  }
}
