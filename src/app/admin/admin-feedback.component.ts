import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminFeedbackItem,
  FEEDBACK_STATUS_LABEL,
  FeedbackKind,
  FeedbackService,
  FeedbackStatus,
  FeedbackSummary,
} from '../services/feedback.service';

interface Draft {
  status: FeedbackStatus;
  release: string;
  adminNote: string;
}

/**
 * Admin only: problems, ideas and content mistakes parents reported. Triage each one (status, the
 * release it was fixed in, a note the parent reads), and copy the open ones as one Markdown fix list
 * to paste into a coding session. The fix list names no family.
 */
@Component({
  selector: 'app-admin-feedback',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <section class="card fb" aria-labelledby="fb-title">
      <div class="row">
        <h2 id="fb-title">Reports &amp; ideas <span class="hint">({{ summary()?.total ?? 0 }})</span></h2>
        <div class="tools">
          <button type="button" (click)="copyFixList()" [disabled]="copying()">{{ copying() ? 'Copying…' : '📋 Copy fix list' }}</button>
          <button type="button" (click)="load()">↻</button>
        </div>
      </div>
      @if (copied()) { <p class="ok" role="status">{{ copied() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

      @if (summary(); as s) {
        <div class="chips" role="group" aria-label="Show">
          @for (f of filters; track f.key) {
            <button type="button" class="chip" [class.on]="filter() === f.key" [attr.aria-pressed]="filter() === f.key" (click)="filter.set(f.key)">
              {{ f.label }} <span class="num">{{ f.key === 'open' ? s.byStatus.new + s.byStatus.planned : f.key === 'all' ? s.total : s.byStatus[f.key] }}</span>
            </button>
          }
        </div>

        @if (!shown().length) {
          <p class="meta">{{ s.total ? 'Nothing here.' : 'No reports yet. Parents send them from 🐞 Report on their dashboard or the header icon.' }}</p>
        }
        <ul class="list">
          @for (item of shown(); track item.id) {
            <li class="item" [attr.data-status]="item.status">
              <div class="row">
                <span class="kind">{{ icon[item.kind] }} <strong>{{ item.ref }}</strong></span>
                <span class="meta">{{ item.createdAt | date: 'd MMM y, h:mm a' }}</span>
              </div>
              <p class="who meta">{{ item.name || 'Parent' }} · {{ item.email }}{{ item.grade ? ' · Class ' + item.grade : '' }}{{ item.page ? ' · ' + item.page : '' }}{{ item.device ? ' · ' + item.device : '' }}</p>
              <p class="msg">{{ item.message }}</p>
              @if (item.pasted) {
                <details><summary>Pasted ({{ item.pasted.length }} characters)</summary><pre>{{ item.pasted }}</pre></details>
              }
              <div class="triage">
                <label>Status
                  <select [ngModel]="draft(item).status" (ngModelChange)="edit(item, { status: $event })">
                    @for (st of statuses; track st) { <option [value]="st">{{ statusLabel[st] }}</option> }
                  </select>
                </label>
                <label>Release
                  <input type="text" maxlength="60" placeholder="e.g. 2026.12.07" [ngModel]="draft(item).release" (ngModelChange)="edit(item, { release: $event })" />
                </label>
                <label class="note">Note the parent sees
                  <input type="text" maxlength="1000" placeholder="e.g. Fixed: the hint no longer gives the answer away." [ngModel]="draft(item).adminNote" (ngModelChange)="edit(item, { adminNote: $event })" />
                </label>
                <button type="button" (click)="save(item)" [disabled]="!changed(item) || saving() === item.id">{{ saving() === item.id ? 'Saving…' : 'Save' }}</button>
              </div>
            </li>
          }
        </ul>
      } @else if (!error()) {
        <p class="meta">Loading reports…</p>
      }
    </section>
  `,
  styles: [`
    .fb { display: grid; gap: 12px; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    h2 { margin: 0; }
    .hint, .meta { color: #64748b; font-weight: 400; font-size: 0.9rem; margin: 0; }
    .tools { display: flex; gap: 8px; }
    button { min-height: 36px; padding: 0 12px; border-radius: 10px; border: 1px solid #cbd5e1; background: #fff; font-weight: 600; cursor: pointer; }
    button:disabled { opacity: 0.5; cursor: default; }
    .ok { color: #166534; margin: 0; }
    .error { color: #b91c1c; margin: 0; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { border-radius: 999px; font-weight: 600; }
    .chip.on { background: #1e293b; border-color: #1e293b; color: #fff; }
    .num { font-variant-numeric: tabular-nums; opacity: 0.8; }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .item { border: 1px solid #e2e8f0; border-left: 4px solid #6366f1; border-radius: 12px; padding: 10px 12px; display: grid; gap: 6px; }
    .item[data-status='planned'] { border-left-color: #f59e0b; }
    .item[data-status='fixed'] { border-left-color: #16a34a; }
    .item[data-status='wont-fix'] { border-left-color: #94a3b8; }
    .who { overflow-wrap: anywhere; }
    .msg { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; color: #191919; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #f8fafc; border-radius: 8px; padding: 8px; margin: 6px 0 0; font-size: 0.85rem; max-height: 240px; overflow: auto; }
    .triage { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
    .triage label { display: grid; gap: 2px; font-size: 0.8rem; color: #475569; }
    .triage .note { flex: 1 1 260px; }
    select, input { font: inherit; padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 8px; min-height: 36px; box-sizing: border-box; }
    .note input { width: 100%; }
  `],
})
export class AdminFeedbackComponent implements OnInit {
  private readonly api = inject(FeedbackService);

  readonly statuses: FeedbackStatus[] = ['new', 'planned', 'fixed', 'wont-fix'];
  readonly statusLabel: Record<FeedbackStatus, string> = { ...FEEDBACK_STATUS_LABEL, new: 'New' };
  readonly icon: Record<FeedbackKind, string> = { problem: '🐞', content: '✏️', idea: '💡' };
  readonly filters: Array<{ key: 'open' | 'all' | FeedbackStatus; label: string }> = [
    { key: 'open', label: 'Open' }, { key: 'new', label: 'New' }, { key: 'planned', label: 'Planned' },
    { key: 'fixed', label: 'Fixed' }, { key: 'wont-fix', label: 'Not planned' }, { key: 'all', label: 'All' },
  ];

  readonly items = signal<AdminFeedbackItem[]>([]);
  readonly summary = signal<FeedbackSummary | null>(null);
  readonly filter = signal<'open' | 'all' | FeedbackStatus>('open');
  readonly drafts = signal<Record<string, Draft>>({});
  readonly saving = signal('');
  readonly copying = signal(false);
  readonly copied = signal('');
  readonly error = signal('');

  readonly shown = computed(() => {
    const f = this.filter();
    return this.items().filter((item) => (f === 'all' ? true : f === 'open' ? item.status === 'new' || item.status === 'planned' : item.status === f));
  });

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.error.set('');
    try {
      const { summary, items } = await this.api.all();
      this.summary.set(summary);
      this.items.set(items);
      this.drafts.set({});
    } catch {
      this.error.set('Could not load reports.');
    }
  }

  draft(item: AdminFeedbackItem): Draft {
    return this.drafts()[item.id] ?? { status: item.status, release: item.release, adminNote: item.adminNote };
  }

  edit(item: AdminFeedbackItem, change: Partial<Draft>): void {
    this.drafts.update((all) => ({ ...all, [item.id]: { ...this.draft(item), ...change } }));
  }

  changed(item: AdminFeedbackItem): boolean {
    const d = this.drafts()[item.id];
    return !!d && (d.status !== item.status || d.release !== item.release || d.adminNote !== item.adminNote);
  }

  async save(item: AdminFeedbackItem): Promise<void> {
    this.saving.set(item.id);
    this.error.set('');
    try {
      const updated = await this.api.update(item.id, this.draft(item));
      this.items.update((all) => all.map((x) => (x.id === item.id ? updated : x)));
      this.drafts.update((all) => {
        const { [item.id]: _done, ...rest } = all;
        return rest;
      });
      this.summary.update((s) => (s ? recount(s, this.items()) : s));
    } catch (err) {
      this.error.set((err as Error).message || 'Could not save.');
    } finally {
      this.saving.set('');
    }
  }

  /** The open reports (new and planned) as Markdown, copied to the clipboard */
  async copyFixList(): Promise<void> {
    this.copying.set(true);
    this.copied.set('');
    this.error.set('');
    try {
      const markdown = await this.api.fixList(['new', 'planned']);
      await navigator.clipboard.writeText(markdown);
      const count = this.items().filter((i) => i.status === 'new' || i.status === 'planned').length;
      this.copied.set(`Copied ${count} open report${count === 1 ? '' : 's'}. Paste it into a coding session to fix them for the next release; families are not named in it.`);
    } catch {
      this.error.set('Could not copy the fix list. Check clipboard permission and try again.');
    } finally {
      this.copying.set(false);
    }
  }
}

function recount(summary: FeedbackSummary, items: AdminFeedbackItem[]): FeedbackSummary {
  const byStatus = { new: 0, planned: 0, fixed: 0, 'wont-fix': 0 } as Record<FeedbackStatus, number>;
  const byKind = { problem: 0, idea: 0, content: 0 } as Record<FeedbackKind, number>;
  for (const item of items) {
    byStatus[item.status] += 1;
    byKind[item.kind] += 1;
  }
  return { ...summary, total: items.length, byStatus, byKind };
}
