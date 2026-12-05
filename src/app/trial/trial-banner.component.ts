import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AccessService, AccessStatus } from '../services/access.service';

/**
 * How much of the free trial a child has used. The student sees it only near the end and after;
 * a parent (compact) sees it for every child on the trial, so the lock is never a surprise.
 */
@Component({
  selector: 'app-trial-banner',
  standalone: true,
  imports: [DatePipe],
  template: `
    @if (status(); as s) {
      @if (s.state === 'ended' || s.state === 'closed') {
        <p class="trial ended" role="status">
          🔒 Free trial used ({{ s.usedHours }} of {{ s.hourLimit }} hours, {{ s.usedSheets }} of {{ s.sheetLimit }} sheets).
          @if (s.state === 'ended' && s.reportsUntil) { Reports stay open until {{ s.reportsUntil | date: 'd MMM y' }}. }
          To keep practising, email <a [href]="'mailto:' + s.contactEmail + '?subject=MindSprint-Math%20free%20trial'">{{ s.contactEmail }}</a>.
        </p>
      } @else if (s.state === 'warning') {
        <p class="trial warning" role="status">
          ⏳ Free trial almost used: {{ s.usedHours }} of {{ s.hourLimit }} hours, {{ s.usedSheets }} of {{ s.sheetLimit }} sheets.
          Email <a [href]="'mailto:' + s.contactEmail + '?subject=MindSprint-Math%20free%20trial'">{{ s.contactEmail }}</a> to keep going.
        </p>
      } @else if (compact() && s.state === 'active') {
        <!-- A thin bar while the trial is going fine; the full message only near the end -->
        <div class="trial active">
          <span class="bar" role="progressbar" aria-label="Free trial used" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="usedPercent(s)">
            <span class="fill" [style.width.%]="usedPercent(s)"></span>
          </span>
          <span class="bar-text">Free trial: {{ s.usedHours }} of {{ s.hourLimit }} h · {{ s.usedSheets }} of {{ s.sheetLimit }} sheets</span>
        </div>
      }
    }
  `,
  styles: [
    `
      .trial { margin: 0; padding: 10px 12px; border-radius: 12px; font-size: 0.9rem; line-height: 1.5; overflow-wrap: anywhere; }
      .trial a { font-weight: 700; color: inherit; }
      .warning { background: #fef9c3; color: #713f12; border: 1px solid #fde68a; }
      .ended { background: #fee2e2; color: #7f1d1d; border: 1px solid #fecaca; }
      .active { padding: 0; display: flex; align-items: center; gap: 10px; color: #64748b; font-size: 0.8rem; }
      .bar { flex: 0 0 72px; height: 6px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
      .fill { display: block; height: 100%; border-radius: 999px; background: #94a3b8; }
    `,
  ],
})
export class TrialBannerComponent implements OnInit {
  private readonly api = inject(AccessService);

  readonly studentId = input.required<string>();
  /** Parent view: also show usage while the trial is going fine */
  readonly compact = input(false);
  readonly status = signal<AccessStatus | null>(null);

  /** Whichever runs out first: hours or sheets */
  usedPercent(s: AccessStatus): number {
    const share = (used: number, limit: number) => (limit > 0 ? used / limit : 0);
    return Math.min(100, Math.round(Math.max(share(Number(s.usedHours), Number(s.hourLimit)), share(Number(s.usedSheets), Number(s.sheetLimit))) * 100));
  }

  async ngOnInit(): Promise<void> {
    this.status.set(await this.api.status(this.studentId()));
  }
}
