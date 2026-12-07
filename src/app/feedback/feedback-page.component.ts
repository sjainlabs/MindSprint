import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LearningApiService, ParentStudentSummary } from '../services/learning-api.service';
import {
  FEEDBACK_KIND_LABEL,
  FEEDBACK_STATUS_LABEL,
  FeedbackItem,
  FeedbackKind,
  FeedbackService,
  MAX_FEEDBACK_MESSAGE,
  MAX_FEEDBACK_PASTED,
  describeDevice,
} from '../services/feedback.service';

/**
 * Report a problem, an idea or a mistake in a question. Parents only (children never type free text
 * to us). The page they came from and the device are attached for them, and their earlier reports
 * show what happened to each one.
 */
@Component({
  selector: 'app-feedback-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <main class="page">
      <header>
        <h1>Report a problem or idea</h1>
        <p class="lead">Tell us what went wrong or what would help. Every report is read, and you can see below what happened to it.</p>
      </header>

      @if (sent(); as done) {
        <section class="card thanks" role="status">
          <div class="big" aria-hidden="true">🙏</div>
          <h2>Thank you, we've got it</h2>
          <p>Your reference is <strong class="ref">{{ done.ref }}</strong>. We look at reports before each release, and you'll see the status change below.</p>
          <div class="actions">
            <button type="button" class="btn primary" (click)="another()">Report something else</button>
            @if (from()) { <a class="btn" [routerLink]="fromPath()" [queryParams]="fromQuery()">Back to where I was</a> }
          </div>
        </section>
      } @else {
        <form class="card" (ngSubmit)="send()" aria-labelledby="form-title">
          <h2 id="form-title" class="sr-only">Your report</h2>

          <fieldset class="kinds">
            <legend>What is it about?</legend>
            @for (k of kinds; track k) {
              <label class="kind" [class.on]="kind() === k">
                <input type="radio" name="kind" [value]="k" [checked]="kind() === k" (change)="kind.set(k)" />
                <span aria-hidden="true">{{ icon[k] }}</span> {{ kindLabel[k] }}
              </label>
            }
          </fieldset>

          <label class="field">
            <span class="label">{{ kind() === 'idea' ? 'Your idea' : 'What happened?' }}</span>
            <textarea name="message" rows="5" [maxlength]="maxMessage" required [ngModel]="message()" (ngModelChange)="message.set($event)"
              [placeholder]="placeholder()"></textarea>
            <span class="count">{{ message().length }} / {{ maxMessage }}</span>
          </label>

          <label class="field">
            <span class="label">Paste anything that helps <span class="optional">(optional)</span></span>
            <textarea name="pasted" rows="4" [maxlength]="maxPasted" [ngModel]="pasted()" (ngModelChange)="pasted.set($event)"
              placeholder="The question, the answer it expected, an error message…"></textarea>
          </label>

          @if (children().length) {
            <label class="field">
              <span class="label">Which child was using it? <span class="optional">(optional)</span></span>
              <select name="child" [ngModel]="childId()" (ngModelChange)="childId.set($event)">
                <option value="">Not about one child</option>
                @for (c of children(); track c.id) { <option [value]="c.id">{{ c.name }} ({{ gradeLabel(c.grade) }})</option> }
              </select>
            </label>
          }

          <p class="context">
            We'll add: {{ from() ? 'the page you were on (' + from() + '), ' : '' }}your device ({{ device }}){{ childId() ? ' and your child\\'s class' : '' }}.
            Please don't paste passwords or other private details.
          </p>

          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button type="submit" class="btn primary" [disabled]="!canSend()">{{ sending() ? 'Sending…' : 'Send report' }}</button>
        </form>
      }

      <section class="card mine" aria-labelledby="mine-title">
        <h2 id="mine-title">Your reports</h2>
        @if (loadingMine()) {
          <p class="muted">Loading…</p>
        } @else if (!mine().length) {
          <p class="muted">Nothing yet. Reports you send will show here with what happened to them.</p>
        } @else {
          <ul>
            @for (item of mine(); track item.id) {
              <li>
                <div class="row">
                  <span class="status" [attr.data-status]="item.status">{{ statusLabel[item.status] }}{{ item.status === 'fixed' && item.release ? ' in ' + item.release : '' }}</span>
                  <span class="muted">{{ icon[item.kind] }} {{ item.ref }} · {{ item.createdAt.slice(0, 10) }}</span>
                </div>
                <p class="msg">{{ item.message }}</p>
                @if (item.adminNote) { <p class="note"><strong>From us:</strong> {{ item.adminNote }}</p> }
              </li>
            }
          </ul>
        }
      </section>
    </main>
  `,
  styles: [`
    .page { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 16px; }
    h1 { margin: 0 0 4px; font-size: 1.5rem; }
    .lead, .muted { color: #475569; margin: 0; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 18px; display: grid; gap: 14px; }
    .kinds { border: 0; padding: 0; margin: 0; display: grid; gap: 8px; }
    .kinds legend { font-weight: 600; margin-bottom: 6px; }
    .kind { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 12px; cursor: pointer; min-height: 44px; }
    .kind.on { border-color: #6d28d9; background: #f5f3ff; }
    .kind input { accent-color: #6d28d9; }
    .field { display: grid; gap: 6px; }
    .label { font-weight: 600; }
    .optional { font-weight: 400; color: #64748b; }
    textarea, select { font: inherit; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px; width: 100%; box-sizing: border-box; }
    textarea:focus, select:focus { outline: 2px solid #6d28d9; outline-offset: 1px; }
    .count { justify-self: end; font-size: 0.8rem; color: #64748b; }
    .context { font-size: 0.88rem; color: #475569; margin: 0; }
    .error { color: #b91c1c; margin: 0; }
    .btn { display: inline-flex; justify-content: center; align-items: center; min-height: 44px; padding: 0 18px; border-radius: 12px; border: 1px solid #cbd5e1; background: #fff; color: #1e293b; font-weight: 600; text-decoration: none; cursor: pointer; }
    .btn.primary { background: #6d28d9; border-color: #6d28d9; color: #fff; }
    .btn:disabled { opacity: 0.55; cursor: default; }
    .thanks { text-align: center; justify-items: center; }
    .thanks .big { font-size: 2.4rem; }
    .thanks h2 { margin: 0; }
    .ref { font-family: ui-monospace, monospace; letter-spacing: 0.04em; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
    .mine h2 { margin: 0; font-size: 1.1rem; }
    .mine ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .mine li { border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px 12px; display: grid; gap: 6px; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
    .status { font-size: 0.8rem; font-weight: 700; padding: 2px 10px; border-radius: 999px; background: #e0e7ff; color: #3730a3; }
    .status[data-status='planned'] { background: #fef3c7; color: #92400e; }
    .status[data-status='fixed'] { background: #dcfce7; color: #166534; }
    .status[data-status='wont-fix'] { background: #f1f5f9; color: #475569; }
    .msg { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .note { margin: 0; padding: 8px 10px; border-radius: 10px; background: #f0fdf4; color: #14532d; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `],
})
export class FeedbackPageComponent implements OnInit {
  private readonly api = inject(FeedbackService);
  private readonly learning = inject(LearningApiService);
  private readonly route = inject(ActivatedRoute);

  readonly kinds: FeedbackKind[] = ['problem', 'content', 'idea'];
  readonly kindLabel = FEEDBACK_KIND_LABEL;
  readonly statusLabel = FEEDBACK_STATUS_LABEL;
  readonly icon: Record<FeedbackKind, string> = { problem: '🐞', content: '✏️', idea: '💡' };
  readonly maxMessage = MAX_FEEDBACK_MESSAGE;
  readonly maxPasted = MAX_FEEDBACK_PASTED;
  readonly device = describeDevice();

  readonly kind = signal<FeedbackKind>('problem');
  readonly message = signal('');
  readonly pasted = signal('');
  readonly childId = signal('');
  readonly children = signal<ParentStudentSummary[]>([]);
  readonly from = signal('');
  readonly sending = signal(false);
  readonly error = signal('');
  readonly sent = signal<FeedbackItem | null>(null);
  readonly mine = signal<FeedbackItem[]>([]);
  readonly loadingMine = signal(true);

  readonly canSend = computed(() => !this.sending() && this.message().trim().length > 0);
  readonly placeholder = computed(() => ({
    problem: 'What were you doing, and what went wrong? E.g. "The Next button did nothing after question 4."',
    content: 'Which question, and what is wrong with it? E.g. "It marked 350 wrong for 300 g + 50 g."',
    idea: 'What would make MindSprint-Math better for your family?',
  })[this.kind()]);

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const from = params.get('from') ?? '';
    // Only a path inside the app, never a link elsewhere
    this.from.set(from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/feedback') ? from.slice(0, 200) : '');
    const kind = params.get('kind');
    if (kind === 'idea' || kind === 'content' || kind === 'problem') this.kind.set(kind);
    if (params.get('child')) this.childId.set(params.get('child')!);
    void this.loadChildren();
    void this.loadMine();
  }

  fromPath(): string {
    return this.from().split('?')[0];
  }

  fromQuery(): Record<string, string> {
    return Object.fromEntries(new URLSearchParams(this.from().split('?')[1] ?? ''));
  }

  gradeLabel(grade: string): string {
    return grade === 'K' || grade === '0' ? 'Kindergarten' : `Class ${grade}`;
  }

  async send(): Promise<void> {
    if (!this.canSend()) return;
    this.sending.set(true);
    this.error.set('');
    try {
      const item = await this.api.send({
        kind: this.kind(),
        message: this.message().trim(),
        pasted: this.pasted().trim(),
        page: this.from(),
        studentId: this.childId(),
        device: this.device,
      });
      this.sent.set(item);
      this.mine.set([item, ...this.mine()]);
      this.message.set('');
      this.pasted.set('');
    } catch (err) {
      this.error.set((err as Error).message || 'Could not send. Please try again.');
    } finally {
      this.sending.set(false);
    }
  }

  another(): void {
    this.sent.set(null);
  }

  private async loadChildren(): Promise<void> {
    try {
      this.children.set(await this.learning.getParentStudents());
    } catch {
      // The child picker is optional
    }
  }

  private async loadMine(): Promise<void> {
    try {
      this.mine.set(await this.api.mine());
    } catch {
      // Shown as empty; sending still works
    } finally {
      this.loadingMine.set(false);
    }
  }
}
