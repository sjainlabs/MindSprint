import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AnalystCode, AnalystCodeService } from '../analyst/analyst-api.service';
import { formatAnalystCode } from '../analyst/analyst-code';
import {
  ReportShare,
  ReportShareService,
  SHARE_EXPIRIES,
  SHARE_LABELS,
  ShareExpiry,
  ShareLabel,
  shareLabelText,
  viewerLink,
} from '../services/report-share.service';

/**
 * A parent shares one child's progress, read-only, with people they name by email: grandparents,
 * a school teacher, a tutor. Each person signs in with Google using that email. The parent decides
 * per person whether they see the questions and answers, and how long access lasts.
 */
@Component({
  selector: 'app-share-reports-modal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="backdrop" (click)="closed.emit()">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="share-title" (click)="$event.stopPropagation()">
        <h2 id="share-title">Share reports</h2>
        <p class="who">{{ studentName() }}</p>
        <p class="muted">
          People you add sign in with Google using that email and see {{ studentName() }}'s learning plan and reports.
          They can't practise, take tests or change anything.
        </p>

        @if (loading()) {
          <p class="muted" aria-busy="true">Loading…</p>
        } @else if (loadError()) {
          <p class="error" role="alert">{{ loadError() }}</p>
          <button type="button" class="primary" (click)="load()">Try again</button>
        } @else {
          @if (shares().length > 0) {
            <h3>Shared with</h3>
            <ul class="people">
              @for (s of shares(); track s.shareId) {
                <li class="person" [class.ended]="ended(s)">
                  <div class="person-head">
                    <div class="person-who">
                      <strong>{{ s.viewerName || s.email }}</strong>
                      @if (s.viewerName) { <span class="muted small">{{ s.email }}</span> }
                    </div>
                    <span class="pill">{{ labelText(s.label) }}</span>
                  </div>
                  <p class="muted small">
                    {{ s.lastViewedAt ? 'Last opened ' + day(s.lastViewedAt) : 'Not opened yet' }} ·
                    @if (ended(s)) { <span class="warn">Access ended {{ day(s.expiresAt!) }}</span> }
                    @else { {{ s.expiresAt ? 'Until ' + day(s.expiresAt) : 'No end date' }} }
                  </p>
                  <label class="check">
                    <input type="checkbox" [checked]="s.details" [disabled]="busy()" (change)="setDetails(s, $any($event.target).checked)" />
                    Can see questions and answers
                  </label>
                  <div class="row">
                    <label class="inline">
                      <span class="small">{{ ended(s) ? 'Renew for' : 'Change access to' }}</span>
                      <select [disabled]="busy()" (change)="renew(s, $any($event.target).value); $any($event.target).value = ''">
                        <option value="" selected disabled>Choose…</option>
                        @for (e of expiries; track e.value) { <option [value]="e.value">{{ e.text }}</option> }
                      </select>
                    </label>
                    @if (confirmRemove() === s.shareId) {
                      <button type="button" class="danger-btn" [disabled]="busy()" (click)="remove(s)">Yes, remove</button>
                      <button type="button" class="ghost" (click)="confirmRemove.set(null)">Cancel</button>
                    } @else {
                      <button type="button" class="danger-text" (click)="confirmRemove.set(s.shareId)">Remove</button>
                    }
                  </div>
                </li>
              }
            </ul>
          }

          <form class="add" (ngSubmit)="add()">
            <h3>Add a person</h3>
            <label>
              <span class="small">Their Google email</span>
              <input type="email" name="email" [(ngModel)]="email" required autocomplete="off" placeholder="grandma@gmail.com" />
            </label>
            <div class="two">
              <label>
                <span class="small">Who they are</span>
                <select name="label" [(ngModel)]="label">
                  @for (l of labels; track l.value) { <option [value]="l.value">{{ l.text }}</option> }
                </select>
              </label>
              <label>
                <span class="small">Access</span>
                <select name="expiry" [(ngModel)]="expiry">
                  @for (e of expiries; track e.value) { <option [value]="e.value">{{ e.text }}</option> }
                </select>
              </label>
            </div>
            <label class="check">
              <input type="checkbox" name="details" [(ngModel)]="details" />
              Can see questions and answers in worksheets and tests
            </label>
            <p class="muted small">Without this they see scores, progress and dates, but not the questions or {{ studentName() }}'s answers.</p>
            <button type="submit" class="primary" [disabled]="busy() || !email.trim()">{{ busy() ? 'Sharing…' : 'Share' }}</button>
          </form>

          @if (justAdded()) {
            <div class="sent" role="status">
              <p>Shared with {{ justAdded() }}. Send them this link to sign in:</p>
              <div class="link-row">
                <input readonly [value]="link" (focus)="$any($event.target).select()" aria-label="Sign-in link" />
                <button type="button" class="ghost" (click)="copyLink()">{{ copied() ? 'Copied!' : 'Copy link' }}</button>
              </div>
            </div>
          }

          @if (oldCode(); as c) {
            <div class="old-code">
              <p class="small">An old access code ({{ formatCode(c.code) }}) still opens these reports until {{ day(c.expiresAt) }}. Codes are no longer made, because anyone holding one could look.</p>
              <button type="button" class="danger-text" [disabled]="busy()" (click)="revokeOldCode()">Turn it off now</button>
            </div>
          }
        }

        @if (actionError()) {
          <p class="error" role="alert">{{ actionError() }}</p>
        }

        <button type="button" class="ghost done" (click)="closed.emit()">Done</button>
      </section>
    </div>
  `,
  styles: [
    `
      .backdrop { position: fixed; inset: 0; z-index: 50; background: rgba(15, 23, 42, 0.5); display: grid; place-items: center; padding: 16px; overflow-y: auto; }
      .modal { width: min(480px, 100%); box-sizing: border-box; background: #fff; border-radius: 16px; padding: 16px; display: grid; gap: 10px; max-height: calc(100vh - 32px); overflow-y: auto; }
      h2, h3, p { margin: 0; }
      h3 { font-size: 1rem; color: #0f172a; margin-top: 4px; }
      p, li { color: #334155; }
      .who { font-weight: 700; color: #475569; margin-top: -6px; }
      .muted { color: #64748b; font-size: 0.9rem; }
      .small { font-size: 0.82rem; }
      .warn { color: #b45309; font-weight: 700; }
      .people { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
      .person { border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px; display: grid; gap: 6px; }
      .person.ended { background: #fffbeb; border-color: #fde68a; }
      .person-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
      .person-who { display: grid; min-width: 0; overflow-wrap: anywhere; }
      .pill { flex: none; background: #ede9fe; color: #4c1d95; border-radius: 999px; padding: 2px 10px; font-size: 0.78rem; font-weight: 800; }
      .check { display: flex; gap: 8px; align-items: center; font-size: 0.9rem; color: #0f172a; }
      .check input { width: 18px; height: 18px; }
      .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
      .inline { display: grid; gap: 2px; flex: 1 1 180px; }
      .add { display: grid; gap: 8px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
      .add label:not(.check) { display: grid; gap: 4px; }
      .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      input[type='email'], select, .link-row input { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; font: inherit; min-height: 44px; box-sizing: border-box; width: 100%; background: #fff; }
      .sent { display: grid; gap: 6px; padding: 10px; border-radius: 12px; background: #ecfdf5; border: 1px solid #a7f3d0; }
      .link-row { display: flex; gap: 8px; }
      .link-row input { flex: 1; min-width: 0; font-size: 0.85rem; background: #f8fafc; }
      .old-code { display: grid; gap: 6px; padding: 10px; border-radius: 12px; background: #f8fafc; border: 1px dashed #cbd5e1; }
      button { border: 0; border-radius: 12px; padding: 10px 12px; font-weight: 700; background: #e2e8f0; color: #0f172a; cursor: pointer; min-height: 44px; }
      button:disabled { opacity: 0.6; cursor: not-allowed; }
      button:focus-visible, input:focus-visible, select:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .primary { background: #2563eb; color: #fff; }
      .ghost { background: #f1f5f9; }
      .danger-text { background: #fef2f2; color: #b91c1c; }
      .danger-btn { background: #dc2626; color: #fff; }
      .error { color: #b91c1c; }
      .done { margin-top: 4px; }
      @media (max-width: 420px) { .two { grid-template-columns: 1fr; } }
    `,
  ],
})
export class ShareReportsModalComponent implements OnInit {
  private readonly api = inject(ReportShareService);
  private readonly codes = inject(AnalystCodeService);

  readonly studentId = input.required<string>();
  readonly studentName = input('');
  readonly closed = output<void>();

  readonly labels = SHARE_LABELS;
  readonly expiries = SHARE_EXPIRIES;
  readonly labelText = shareLabelText;
  readonly formatCode = formatAnalystCode;
  readonly link = viewerLink();

  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly actionError = signal('');
  readonly busy = signal(false);
  readonly shares = signal<ReportShare[]>([]);
  readonly oldCode = signal<AnalystCode | null>(null);
  readonly confirmRemove = signal<string | null>(null);
  readonly justAdded = signal('');
  readonly copied = signal(false);

  email = '';
  label: ShareLabel = 'grandparent';
  expiry: ShareExpiry = 'none';
  details = false;

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    try {
      const [shares, code] = await Promise.all([this.api.list(this.studentId()), this.codes.get(this.studentId()).catch(() => null)]);
      this.shares.set(shares);
      this.oldCode.set(code);
    } catch (err) {
      this.loadError.set(message(err, "Couldn't load who the reports are shared with."));
    } finally {
      this.loading.set(false);
    }
  }

  add(): Promise<void> {
    const email = this.email.trim();
    return this.run(async () => {
      const share = await this.api.create(this.studentId(), { email, label: this.label, details: this.details, expiry: this.expiry });
      this.shares.update((list) => [share, ...list]);
      this.justAdded.set(email);
      this.email = '';
      this.details = false;
    }, "Couldn't share the reports.");
  }

  setDetails(share: ReportShare, details: boolean): Promise<void> {
    return this.run(async () => this.replace(await this.api.update(share.shareId, { details })), "Couldn't change what they see.");
  }

  renew(share: ReportShare, expiry: string): Promise<void> {
    if (!expiry) return Promise.resolve();
    return this.run(async () => this.replace(await this.api.update(share.shareId, { expiry: expiry as ShareExpiry })), "Couldn't change their access.");
  }

  remove(share: ReportShare): Promise<void> {
    return this.run(async () => {
      await this.api.remove(share.shareId);
      this.shares.update((list) => list.filter((s) => s.shareId !== share.shareId));
      this.confirmRemove.set(null);
    }, "Couldn't remove them.");
  }

  revokeOldCode(): Promise<void> {
    return this.run(async () => {
      await this.codes.revoke(this.studentId());
      this.oldCode.set(null);
    }, "Couldn't turn off the old code.");
  }

  ended(share: ReportShare): boolean {
    return share.expiresAt !== null && Date.parse(share.expiresAt) <= Date.now();
  }

  day(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.link);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.actionError.set('Copying is blocked here; select the link and copy it instead.');
    }
  }

  private replace(share: ReportShare): void {
    this.shares.update((list) => list.map((s) => (s.shareId === share.shareId ? share : s)));
  }

  private async run(action: () => Promise<void>, fallback: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    try {
      await action();
    } catch (err) {
      this.actionError.set(message(err, fallback));
    } finally {
      this.busy.set(false);
    }
  }
}

function message(err: unknown, fallback: string): string {
  const m = (err as { message?: string })?.message;
  const code = (err as { code?: string })?.code;
  return m && code !== 'UNKNOWN' ? m : fallback;
}
