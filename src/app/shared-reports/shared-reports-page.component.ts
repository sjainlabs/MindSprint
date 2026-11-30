import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AnalystSessionService } from '../analyst/analyst-session.service';
import { AuthService } from '../services/auth.service';
import { ReportShareService, SharedChild, shareLabelText } from '../services/report-share.service';
import { auth } from '../firebase/firebase.config';

/**
 * Home for someone a parent shared reports with (grandparent, school teacher, tutor): the children
 * shared with this Google account. Opening one shows the read-only learning plan and reports.
 */
@Component({
  selector: 'app-shared-reports-page',
  standalone: true,
  template: `
    <main class="page">
      <header class="card row">
        <div>
          <h1>Shared with you</h1>
          @if (email) { <p class="muted">Signed in as {{ email }}</p> }
        </div>
        <button type="button" class="ghost" (click)="logout()">Sign out</button>
      </header>

      @if (loading()) {
        <section class="card muted" aria-busy="true">Loading…</section>
      } @else if (errorMessage()) {
        <section class="card error" role="alert">
          {{ errorMessage() }}
          <button type="button" (click)="load()">Try again</button>
        </section>
      } @else if (children().length === 0) {
        <section class="card">
          <h2>Nothing shared with this account yet</h2>
          <p>
            Ask the parent to share their child's reports with <strong>{{ email }}</strong>
            (Parent Dashboard → ⋯ → 👪 Share reports). If they used a different email, sign out and sign in with that one.
          </p>
        </section>
      } @else {
        @for (c of children(); track c.shareId) {
          <button type="button" class="card child" (click)="open(c)">
            <span class="child-name" translate="no">{{ c.studentName }}</span>
            <span class="muted">
              Grade {{ gradeText(c.grade) }} · shared with you as {{ labelText(c.label) }}
              {{ c.expiresAt ? '· until ' + day(c.expiresAt) : '' }}
            </span>
            <span class="muted small">{{ c.details ? 'Progress, plus questions and answers' : 'Progress and scores' }}</span>
            <span class="go" aria-hidden="true">View →</span>
          </button>
        }
      }
    </main>
  `,
  styles: [
    `
      .page { max-width: 640px; margin: 0 auto; padding: 16px; display: grid; gap: 12px; }
      .card { background: #fff; border-radius: 16px; padding: 16px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); display: grid; gap: 6px; }
      .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
      h1, h2, p { margin: 0; }
      h1 { font-size: 1.4rem; color: #1e1b4b; }
      h2 { font-size: 1.1rem; }
      p { color: #334155; }
      .muted { color: #64748b; font-size: 0.9rem; overflow-wrap: anywhere; }
      .small { font-size: 0.82rem; }
      .error { color: #b91c1c; }
      button { border: 0; border-radius: 12px; padding: 10px 14px; font: inherit; font-weight: 700; background: #e2e8f0; cursor: pointer; min-height: 44px; }
      button:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .ghost { background: #f1f5f9; }
      .child { text-align: left; font-weight: 400; position: relative; padding-right: 72px; }
      .child:hover { box-shadow: 0 10px 28px rgba(76, 29, 149, 0.16); }
      .child-name { font-size: 1.2rem; font-weight: 800; color: #1e1b4b; }
      .go { position: absolute; right: 16px; top: 50%; transform: translateY(-50%); font-weight: 800; color: #4c1d95; }
    `,
  ],
})
export class SharedReportsPageComponent implements OnInit {
  private readonly api = inject(ReportShareService);
  private readonly sessions = inject(AnalystSessionService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly email = auth.currentUser?.email ?? '';
  readonly labelText = shareLabelText;
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly children = signal<SharedChild[]>([]);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set('');
    try {
      this.children.set(await this.api.mine());
    } catch (err) {
      this.errorMessage.set((err as { message?: string })?.message || 'Unable to load what was shared with you.');
    } finally {
      this.loading.set(false);
    }
  }

  /** The read-only plan and reports pages, reading through this share */
  open(child: SharedChild): void {
    this.sessions.save({
      code: '',
      shareId: child.shareId,
      details: child.details,
      studentId: child.studentId,
      studentName: child.studentName,
      grade: child.grade ?? '',
      expiresAt: child.expiresAt ?? '',
    });
    void this.router.navigate(['/analyst/plan']);
  }

  gradeText(grade: string | null): string {
    if (grade === null || grade === '') return 'not set';
    return grade === '0' || grade.toUpperCase() === 'K' ? 'K' : grade;
  }

  day(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  async logout(): Promise<void> {
    this.sessions.clear();
    await this.authService.logout();
    await this.router.navigate(['/']);
  }
}
