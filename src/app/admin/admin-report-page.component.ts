import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminChildRow, AdminFamilyRow, AdminFeatureUse, AdminPeriod, AdminReport, AdminReportService, AdminTrialState } from '../services/admin-report.service';
import { AdminReview, ReviewService, ReviewSummary } from '../services/review.service';
import { AdminColumnChartComponent, ColumnPoint } from './admin-column-chart.component';
import { AdminFeedbackComponent } from './admin-feedback.component';

const TRIAL_LABEL: Record<AdminTrialState, string> = {
  active: 'Trial',
  warning: 'Trial almost used',
  ended: 'Trial ended',
  closed: 'Reports closed',
  unlimited: 'Unlimited',
};

/**
 * Admin only: new parents and children, how many children practise, and every family's usage.
 * The backend caches the report for 5 minutes; Refresh rebuilds it.
 */
@Component({
  selector: 'app-admin-report-page',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminColumnChartComponent, AdminFeedbackComponent],
  template: `
    <main class="page">
      <header class="card row">
        <div>
          <h1>Admin report</h1>
          <p class="meta" *ngIf="report() as r">Sign-ups and usage · updated {{ r.generatedAt | date: 'd MMM, h:mm a' }}</p>
        </div>
        <button (click)="load(true)" [disabled]="loading()">{{ loading() ? 'Loading…' : '↻ Refresh' }}</button>
      </header>

      <section class="card" *ngIf="loading() && !report()">Building the report… this reads every child's activity, so it can take a few seconds.</section>
      <section class="card error" *ngIf="errorMessage()" role="alert">{{ errorMessage() }}</section>

      <ng-container *ngIf="report() as r">
        <section class="tiles" aria-label="Totals">
          <div class="tile">
            <span class="label">Parents</span>
            <span class="value">{{ r.totals.parents }}</span>
            <span class="note">+{{ r.totals.newParentsLast7 }} this week · +{{ r.totals.newParentsLast30 }} in 30 days</span>
          </div>
          <div class="tile">
            <span class="label">Children</span>
            <span class="value">{{ r.totals.children }}</span>
            <span class="note">+{{ r.totals.newChildrenLast7 }} this week · +{{ r.totals.newChildrenLast30 }} in 30 days<ng-container *ngIf="r.totals.childrenRemoved"> · {{ r.totals.childrenRemoved }} removed</ng-container></span>
          </div>
          <div class="tile" *ngIf="r.totals.outcomes as o">
            <span class="label">Progress between skill checks</span>
            <span class="value">{{ o.childrenRechecked ? (o.bandsPer10Hours > 0 ? '+' : '') + o.bandsPer10Hours : '—' }}</span>
            <span class="note">{{ o.childrenRechecked ? 'skill bands per 10 hours of practice · ' + o.childrenRechecked + ' children re-checked, average ' + (o.averageBandChange > 0 ? '+' : '') + o.averageBandChange + ' bands in ' + o.averageHours + ' hours' : 'Shows once children take a second skill check' }}</span>
          </div>
          <div class="tile">
            <span class="label">Active children, 7 days</span>
            <span class="value">{{ r.totals.activeChildrenLast7 }}</span>
            <span class="note">{{ r.totals.activeChildrenLast30 }} in 30 days · {{ percent(r.totals.activeChildrenLast7, r.totals.children) }} of all children</span>
          </div>
          <div class="tile">
            <span class="label">Practice hours, 7 days</span>
            <span class="value">{{ r.totals.hoursLast7 }}</span>
            <span class="note">{{ r.totals.sheetsLast7 }} sheets · {{ r.totals.hoursAllTime }} hours all time</span>
          </div>
        </section>

        <section class="card funnel" aria-label="Onboarding">
          <h2>Onboarding</h2>
          <ol class="steps">
            <li><span class="step-value">{{ r.totals.parents }}</span> parents signed up</li>
            <li><span class="step-value">{{ r.totals.families }}</span> added a child <span class="hint">({{ r.totals.parentsWithoutChild }} haven't yet)</span></li>
            <li><span class="step-value">{{ r.totals.children - r.totals.childrenNeverPractised }}</span> children practised at least once <span class="hint">({{ r.totals.childrenNeverPractised }} never)</span></li>
            <li><span class="step-value">{{ r.totals.activeChildrenLast7 }}</span> practised in the last 7 days</li>
          </ol>
          <ng-container *ngIf="r.totals.funnel as fn">
            <h3>From adding a child to practising</h3>
            <ol class="steps">
              <li><span class="step-value">{{ fn.added }}</span> children on dashboards</li>
              <li><span class="step-value">{{ fn.opened }}</span> opened as the child <span class="hint">({{ fn.codeUsed }} with their code on their own device; codes counted from Dec 2026)</span></li>
              <li><span class="step-value">{{ fn.skillCheckStarted }}</span> started the skill check <span class="hint">({{ fn.skillCheckDone }} finished, {{ fn.skillCheckSkipped }} skipped)</span></li>
              <li><span class="step-value">{{ fn.practised }}</span> practised <span class="hint">({{ fn.added - fn.opened }} never opened)</span></li>
            </ol>
          </ng-container>
          <p class="hint">
            Trial: {{ r.totals.trial.active + r.totals.trial.warning }} on trial ({{ r.totals.trial.warning }} almost used) ·
            {{ r.totals.trial.ended + r.totals.trial.closed }} ended · {{ r.totals.trial.unlimited }} unlimited ·
            {{ r.totals.teachers }} teachers · {{ r.totals.proposalsWaiting }} AI suggestions waiting for review
          </p>
        </section>

        <section class="card uses" *ngIf="r.totals.features as ft" aria-labelledby="uses-title">
          <h2 id="uses-title">What children use</h2>
          <p class="hint">Children on dashboards now who have used each part: ever, and in the last 7 days. Tables &amp; Facts isn't saved, so it isn't counted.</p>
          <ul class="use-list">
            <li *ngFor="let f of featureRows">
              <span class="use-icon" aria-hidden="true">{{ f.icon }}</span>
              <span class="use-name">{{ f.name }}</span>
              <span class="use-bar" aria-hidden="true"><span [style.width.%]="share(ft[f.key].ever, r.totals.children)"></span></span>
              <span class="use-num"><strong>{{ ft[f.key].ever }}</strong> of {{ r.totals.children }} <span class="hint">· {{ ft[f.key].last7 }} this week</span></span>
            </li>
          </ul>
        </section>

        <section class="card charts">
          <app-admin-column-chart heading="New parents per week" subtitle="Google sign-ups, last 12 weeks (weeks start Monday)"
            unit="parents" periodName="Week" [points]="weekly(r.weekly, 'newParents')" [labelEvery]="2" />
          <app-admin-column-chart heading="New children per week" subtitle="Children added by parents, last 12 weeks"
            unit="children" periodName="Week" [points]="weekly(r.weekly, 'newChildren')" [labelEvery]="2" />
          <app-admin-column-chart heading="Active children per day" subtitle="Did a worksheet, test or Daily Challenge, last 30 days"
            unit="children" periodName="Day" [points]="daily(r.daily, 'activeChildren')" [labelEvery]="5" />
          <app-admin-column-chart heading="Practice hours per day" subtitle="Timed worksheets, tests and Daily Challenge, last 30 days"
            unit="hours" periodName="Day" [points]="daily(r.daily, 'hours')" [labelEvery]="5" />
        </section>

        <app-admin-feedback />

        <section class="card reviews" aria-labelledby="reviews-title">
          <h2 id="reviews-title">Reviews <span class="hint">({{ reviewSummary()?.count ?? 0 }})</span></h2>
          @if (reviewError()) {
            <p class="error" role="alert">{{ reviewError() }}</p>
          } @else if (reviewSummary(); as s) {
            @if (s.count === 0) {
              <p class="meta">No reviews yet. Parents rate MindSprint-Math from "⭐ Rate us" on their dashboard.</p>
            } @else {
              <div class="review-top">
                <div class="avg">
                  <span class="value">{{ s.average }}</span>
                  <span class="note">average of {{ s.count }} · {{ quotable() }} may be quoted</span>
                </div>
                <ul class="dist" aria-label="Ratings by stars">
                  @for (n of [5, 4, 3, 2, 1]; track n) {
                    <li>
                      <span class="dist-label">{{ n }} ★</span>
                      <span class="dist-track"><span class="dist-bar" [style.width.%]="share(s.stars[n - 1], s.count)"></span></span>
                      <span class="num dist-count">{{ s.stars[n - 1] }}</span>
                    </li>
                  }
                </ul>
              </div>
              <ul class="review-list">
                @for (rv of reviews(); track rv.parentId) {
                  <li class="review">
                    <div class="row">
                      <span class="stars-text" [attr.aria-label]="rv.rating + ' out of 5 stars'">{{ starsText(rv.rating) }}</span>
                      <span class="meta">{{ rv.updatedAt | date: 'd MMM y' }}</span>
                    </div>
                    <p class="review-who">
                      {{ rv.name || 'Parent' }} <span class="meta">· {{ rv.email }} · {{ rv.childCount }} {{ rv.childCount === 1 ? 'child' : 'children' }}{{ rv.grades.length ? ', grade ' + gradesText(rv.grades) : '' }}</span>
                      @if (rv.quoteOk) { <span class="pill" data-state="unlimited">May quote</span> }
                    </p>
                    @if (rv.comment) { <p class="review-text">{{ rv.comment }}</p> } @else { <p class="meta">No comment.</p> }
                  </li>
                }
              </ul>
            }
          } @else {
            <p class="meta">Loading reviews…</p>
          }
        </section>

        <section class="card">
          <div class="row">
            <h2>Families <span class="hint">({{ filtered().length }})</span></h2>
            <div class="filters">
              <label class="check"><input type="checkbox" [ngModel]="activeOnlySig()" (ngModelChange)="activeOnlySig.set($event)" /> Active in 7 days</label>
              <input type="search" placeholder="Search parent, email or child" aria-label="Search families" [ngModel]="query()" (ngModelChange)="query.set($event)" />
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Parent</th>
                  <th scope="col">Signed up</th>
                  <th scope="col">Last sign-in</th>
                  <th scope="col">Child</th>
                  <th scope="col">Grade</th>
                  <th scope="col">Added</th>
                  <th scope="col" class="num">Hours, 7d</th>
                  <th scope="col" class="num">Hours, all</th>
                  <th scope="col">Used</th>
                  <th scope="col">Last active</th>
                  <th scope="col">Access</th>
                </tr>
              </thead>
              <tbody>
                <ng-container *ngFor="let f of filtered()">
                  <tr *ngIf="f.children.length === 0" class="family-start">
                    <td><strong>{{ f.parentName }}</strong><br /><span class="hint">{{ f.email }}</span></td>
                    <td>{{ f.signedUpAt | date: 'd MMM y' }}</td>
                    <td>{{ (f.lastSignInAt | date: 'd MMM y') ?? '—' }}</td>
                    <td colspan="8" class="hint">No child added yet</td>
                  </tr>
                  <tr *ngFor="let c of f.children; let first = first" [class.family-start]="first" [class.removed]="!!c.removedAt">
                    <td>
                      <ng-container *ngIf="first"><strong>{{ f.parentName }}</strong><br /><span class="hint">{{ f.email }}</span></ng-container>
                    </td>
                    <td><ng-container *ngIf="first">{{ f.signedUpAt | date: 'd MMM y' }}</ng-container></td>
                    <td><ng-container *ngIf="first">{{ (f.lastSignInAt | date: 'd MMM y') ?? '—' }}</ng-container></td>
                    <td>{{ c.name }}<span *ngIf="!c.removedAt && c.skillCheck" class="hint"><br />{{ startedText(c) }}</span><ng-container *ngIf="c.removedAt"><br /><span class="pill" data-state="removed" [attr.title]="'Removed by the parent on ' + (c.removedAt | date: 'd MMM y') + '. Record and history kept.'">Removed {{ c.removedAt | date: 'd MMM' }}</span></ng-container></td>
                    <td>{{ gradeText(c.grade) }}</td>
                    <td>{{ (c.joinedAt | date: 'd MMM y') ?? '—' }}</td>
                    <td class="num">{{ c.hoursLast7 }}</td>
                    <td class="num">{{ c.hours }}</td>
                    <td class="used">
                      <ng-container *ngIf="c.usage as u; else sheetsOnly">
                        <span class="u" [class.off]="c.skillCheck !== 'done'" [attr.title]="'Skill check: ' + (c.skillCheck ?? 'not-started')">🧭 {{ c.skillCheck === 'done' ? '✓' : c.skillCheck === 'in-progress' ? '½' : '–' }}</span>
                        <span class="u" [class.off]="!u.worksheets" title="Practice worksheets">📝 {{ u.worksheets }}</span>
                        <span class="u" [class.off]="!u.tests" title="Tests">🎯 {{ u.tests }}</span>
                        <span class="u" [class.off]="!u.dailyDays" title="Daily Challenge days">🔥 {{ u.dailyDays }}</span>
                        <span class="u" [class.off]="!u.abacusRounds" title="Abacus rounds (Math Games)">🧮 {{ u.abacusRounds }}</span>
                        <span class="u" [class.off]="!u.cardReviews" title="Flash cards reviewed (Math Brain)">🃏 {{ u.cardReviews }}</span>
                      </ng-container>
                      <ng-template #sheetsOnly>{{ c.sheets }} sheets</ng-template>
                    </td>
                    <td>{{ c.lastActive ? (c.lastActive | date: 'd MMM y') : 'Never' }}<span *ngIf="c.progress as p" class="hint"><br />{{ p.bandChange > 0 ? '+' : '' }}{{ p.bandChange }} band{{ p.bandChange === 1 || p.bandChange === -1 ? '' : 's' }} in {{ p.hours }} h</span></td>
                    <td><span class="pill" [attr.data-state]="c.removedAt ? 'inactive' : c.trial">{{ c.removedAt ? 'Inactive' : trialLabel(c.trial) }}</span></td>
                  </tr>
                </ng-container>
              </tbody>
            </table>
          </div>
        </section>
      </ng-container>
    </main>
  `,
  styles: [
    `
      .page { max-width: 1120px; margin: 0 auto; padding: 16px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
      .page > * { min-width: 0; }
      .card { background: #fff; border-radius: 16px; padding: 16px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); }
      .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
      h1, h2, p { margin: 0; }
      h1 { font-size: 1.4rem; }
      h2 { font-size: 1.1rem; }
      .meta, .hint { color: #666666; font-size: 0.85rem; font-weight: 400; }
      button { border: 0; border-radius: 12px; padding: 10px 14px; font: inherit; font-weight: 700; background: #eef2ff; color: #3730a3; cursor: pointer; min-height: 44px; }
      button:disabled { opacity: 0.6; cursor: default; }
      button:focus-visible, input:focus-visible, summary:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .error { color: #b91c1c; }

      .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 12px; }
      .tile { background: #fff; border-radius: 16px; padding: 16px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); display: grid; gap: 4px; }
      .label { font-size: 0.85rem; font-weight: 700; color: #666666; }
      .value { font-size: 2rem; font-weight: 800; color: #191919; font-variant-numeric: tabular-nums; line-height: 1.1; }
      .note { font-size: 0.85rem; color: #666666; }

      .funnel { display: grid; gap: 10px; }
      .uses { display: grid; gap: 8px; }
      .use-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
      .use-list li { display: grid; grid-template-columns: 1.6rem 9.5rem 1fr auto; align-items: center; gap: 8px; }
      .use-name { font-weight: 700; color: #1e293b; }
      .use-bar { height: 10px; border-radius: 999px; background: #eef2ff; overflow: hidden; }
      .use-bar span { display: block; height: 100%; border-radius: 999px; background: #6366f1; }
      .use-num { white-space: nowrap; }
      @media (max-width: 560px) { .use-list li { grid-template-columns: 1.6rem 1fr auto; } .use-bar { display: none; } }
      .used { white-space: nowrap; }
      .u { display: inline-block; margin-right: 6px; font-size: 0.85rem; }
      .u.off { opacity: 0.4; }
      .steps { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 8px; }
      .steps li { background: #f9f9f9; border-radius: 12px; padding: 10px 12px; color: #191919; }
      .step-value { display: block; font-size: 1.4rem; font-weight: 800; font-variant-numeric: tabular-nums; }

      .charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 28px; }

      .filters { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
      .check { display: flex; gap: 6px; align-items: center; font-size: 0.9rem; color: #191919; }
      input[type='search'] { border: 1px solid #c2c2c2; border-radius: 10px; padding: 8px 10px; font: inherit; width: min(100%, 280px); min-height: 40px; }
      .table-wrap { overflow-x: auto; margin-top: 10px; }
      table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
      th, td { text-align: left; padding: 8px; border-bottom: 1px solid #e7e7e7; vertical-align: top; color: #191919; }
      th { color: #666666; font-weight: 700; white-space: nowrap; position: sticky; top: 0; background: #fff; }
      .family-start td { border-top: 2px solid #c2c2c2; }
      .num { text-align: right; font-variant-numeric: tabular-nums; }
      .pill { display: inline-block; border-radius: 999px; padding: 2px 10px; font-size: 0.8rem; font-weight: 700; background: #f1f5f9; color: #334155; white-space: nowrap; }
      .pill[data-state='warning'] { background: #fef3c7; color: #78350f; }
      .pill[data-state='ended'], .pill[data-state='closed'] { background: #fee2e2; color: #7f1d1d; }
      .pill[data-state='unlimited'] { background: #dcfce7; color: #14532d; }
      .pill[data-state='removed'] { background: #e2e8f0; color: #475569; margin-top: 2px; }
      .pill[data-state='inactive'] { background: #f1f5f9; color: #64748b; }
      tr.removed td:not(:first-child) { color: #94a3b8; }

      .reviews { display: grid; gap: 12px; }
      .review-top { display: flex; gap: 24px; align-items: center; flex-wrap: wrap; }
      .avg { display: grid; gap: 2px; }
      .dist { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; flex: 1 1 260px; max-width: 420px; }
      .dist li { display: grid; grid-template-columns: 36px 1fr 32px; gap: 8px; align-items: center; font-size: 0.85rem; color: #191919; }
      .dist-track { height: 10px; border-radius: 4px; background: #f1f5f9; overflow: hidden; }
      .dist-bar { display: block; height: 100%; border-radius: 0 4px 4px 0; background: #2370cd; }
      .review-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
      .review { border: 1px solid #e7e7e7; border-radius: 12px; padding: 10px 12px; display: grid; gap: 4px; }
      .stars-text { color: #b45309; font-size: 1.05rem; letter-spacing: 1px; }
      .review-who { font-weight: 700; color: #191919; overflow-wrap: anywhere; }
      .review-text { color: #191919; white-space: pre-wrap; overflow-wrap: anywhere; }
    `,
  ],
})
export class AdminReportPageComponent implements OnInit {
  private readonly api = inject(AdminReportService);
  private readonly reviewApi = inject(ReviewService);

  readonly reviews = signal<AdminReview[]>([]);
  readonly reviewSummary = signal<ReviewSummary | null>(null);
  readonly reviewError = signal('');
  readonly quotable = computed(() => this.reviews().filter((r) => r.quoteOk).length);

  readonly report = signal<AdminReport | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly query = signal('');
  readonly activeOnlySig = signal(false);

  readonly filtered = computed<AdminFamilyRow[]>(() => {
    const families = this.report()?.families ?? [];
    const q = this.query().trim().toLowerCase();
    const activeOnly = this.activeOnlySig();
    const weekAgo = Date.now() - 7 * 86_400_000;
    return families.filter((f) => {
      if (activeOnly && !f.children.some((c) => c.lastActive && Date.parse(c.lastActive) >= weekAgo)) return false;
      if (!q) return true;
      return [f.parentName, f.email, ...f.children.map((c) => c.name)].some((text) => text.toLowerCase().includes(q));
    });
  });

  ngOnInit(): void {
    void this.load(false);
  }

  async load(refresh: boolean): Promise<void> {
    void this.loadReviews();
    this.loading.set(true);
    this.errorMessage.set('');
    try {
      this.report.set(await this.api.report(refresh));
    } catch (error) {
      const status = (error as { status?: number })?.status;
      this.errorMessage.set(status === 403 ? 'This account is not an admin.' : 'Could not load the report. Try Refresh in a minute.');
    } finally {
      this.loading.set(false);
    }
  }

  async loadReviews(): Promise<void> {
    this.reviewError.set('');
    try {
      const { summary, reviews } = await this.reviewApi.all();
      this.reviewSummary.set(summary);
      this.reviews.set(reviews);
    } catch {
      this.reviewError.set('Could not load reviews.');
    }
  }

  share(part: number, whole: number): number {
    return whole === 0 ? 0 : (part / whole) * 100;
  }

  starsText(rating: number): string {
    return '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
  }

  gradesText(grades: string[]): string {
    return grades.map((g) => this.gradeText(g)).join(', ');
  }

  weekly(periods: AdminPeriod[], key: keyof Omit<AdminPeriod, 'start'>): ColumnPoint[] {
    return periods.map((p) => ({ label: this.shortDate(p.start), title: `Week of ${this.shortDate(p.start)}`, value: p[key] }));
  }

  daily(periods: AdminPeriod[], key: keyof Omit<AdminPeriod, 'start'>): ColumnPoint[] {
    return periods.map((p) => ({ label: this.shortDate(p.start), title: this.longDate(p.start), value: p[key] }));
  }

  percent(part: number, whole: number): string {
    return whole === 0 ? '0%' : `${Math.round((part / whole) * 100)}%`;
  }

  gradeText(grade: string): string {
    if (grade === '') return '—';
    return grade === '0' || grade.toUpperCase() === 'K' ? 'K' : grade;
  }

  /** How far a child got: code used, skill check */
  readonly featureRows: Array<{ key: keyof AdminFeatureUse; icon: string; name: string }> = [
    { key: 'skillCheck', icon: '🧭', name: 'Skill check done' },
    { key: 'worksheets', icon: '📝', name: 'Practice worksheets' },
    { key: 'tests', icon: '🎯', name: 'Tests' },
    { key: 'daily', icon: '🔥', name: 'Daily Challenge' },
    { key: 'abacus', icon: '🧮', name: 'Abacus (Math Games)' },
    { key: 'flashCards', icon: '🃏', name: 'Flash cards (Math Brain)' },
  ];

  startedText(child: AdminChildRow): string {
    const code = child.codeFirstUsedAt ? `code used ${new Date(child.codeFirstUsedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : 'code not used';
    const check = { 'not-started': 'no skill check', 'in-progress': 'skill check half-way', done: 'skill check done', skipped: 'skill check skipped' }[child.skillCheck ?? 'not-started'];
    return `${code} · ${check}`;
  }

  trialLabel(state: AdminTrialState): string {
    return TRIAL_LABEL[state] ?? state;
  }

  // Report dates are UTC days; format them as such so they don't shift a day in other time zones
  private shortDate(day: string): string {
    return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  }

  private longDate(day: string): string {
    return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  }
}
