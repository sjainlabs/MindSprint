import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminFamilyRow, AdminPeriod, AdminReport, AdminReportService, AdminTrialState } from '../services/admin-report.service';
import { AdminColumnChartComponent, ColumnPoint } from './admin-column-chart.component';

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
  imports: [CommonModule, FormsModule, AdminColumnChartComponent],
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
            <span class="note">+{{ r.totals.newChildrenLast7 }} this week · +{{ r.totals.newChildrenLast30 }} in 30 days</span>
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
          <p class="hint">
            Trial: {{ r.totals.trial.active + r.totals.trial.warning }} on trial ({{ r.totals.trial.warning }} almost used) ·
            {{ r.totals.trial.ended + r.totals.trial.closed }} ended · {{ r.totals.trial.unlimited }} unlimited ·
            {{ r.totals.teachers }} teachers · {{ r.totals.proposalsWaiting }} AI suggestions waiting for review
          </p>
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
                  <th scope="col" class="num">Sheets</th>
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
                  <tr *ngFor="let c of f.children; let first = first" [class.family-start]="first">
                    <td>
                      <ng-container *ngIf="first"><strong>{{ f.parentName }}</strong><br /><span class="hint">{{ f.email }}</span></ng-container>
                    </td>
                    <td><ng-container *ngIf="first">{{ f.signedUpAt | date: 'd MMM y' }}</ng-container></td>
                    <td><ng-container *ngIf="first">{{ (f.lastSignInAt | date: 'd MMM y') ?? '—' }}</ng-container></td>
                    <td>{{ c.name }}</td>
                    <td>{{ gradeText(c.grade) }}</td>
                    <td>{{ (c.joinedAt | date: 'd MMM y') ?? '—' }}</td>
                    <td class="num">{{ c.hoursLast7 }}</td>
                    <td class="num">{{ c.hours }}</td>
                    <td class="num">{{ c.sheets }}</td>
                    <td>{{ c.lastActive ? (c.lastActive | date: 'd MMM y') : 'Never' }}</td>
                    <td><span class="pill" [attr.data-state]="c.trial">{{ trialLabel(c.trial) }}</span></td>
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
    `,
  ],
})
export class AdminReportPageComponent implements OnInit {
  private readonly api = inject(AdminReportService);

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
