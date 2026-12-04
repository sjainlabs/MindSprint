import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { LearningApiService, type PrintedSheetAwaitingAnswers } from '../services/learning-api.service';

/** Same letters as the backend's codes: no 0/O, 1/I/L or U */
const CODE_LETTERS = /[^23456789ABCDEFGHJKMNPQRSTVWXYZ]/g;

/**
 * Type in the code from a printed worksheet to copy its answers in and get it marked, like a sheet
 * done on screen. The code is on the sheet next to Name and Date. Sheets the family said they'd type
 * in later are listed, so they can be opened with one tap or taken off the list.
 */
@Component({
  selector: 'app-enter-printed-answers-page',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <main class="page">
      <section class="card">
        <h1>📝 Enter answers from a printed sheet</h1>
        <p class="muted">Find the <strong>sheet code</strong> at the top of the paper, next to Name and Date.</p>
        <form (submit)="$event.preventDefault(); open()">
          <label for="sheet-code">Sheet code</label>
          <input
            id="sheet-code"
            class="code"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            inputmode="text"
            maxlength="12"
            placeholder="7K3Q-M9XA"
            [value]="code()"
            (input)="setCode($any($event.target).value)"
          />
          <button type="submit" class="btn primary" [disabled]="!ready()">Open the sheet ▶</button>
        </form>
        @if (waiting().length) {
          <section class="waiting" aria-labelledby="waiting-title">
            <h2 id="waiting-title">Waiting for answers ({{ waiting().length }})</h2>
            <ul>
              @for (sheet of waiting(); track sheet.worksheetId) {
                <li>
                  <div class="sheet-info">
                    <strong>{{ sheet.title }}</strong>
                    <span class="muted small">{{ sheet.questionCount }} questions · printed {{ sheet.printedAt | date: 'd MMM' }} · <span class="mono">{{ sheet.printCode }}</span></span>
                  </div>
                  <div class="actions">
                    <button type="button" class="btn primary small-btn" (click)="openSheet(sheet.printCode)">Enter answers</button>
                    <button type="button" class="btn ghost small-btn" (click)="dismiss(sheet)" [attr.aria-label]="'Take ' + sheet.printCode + ' off the list'">Not doing it</button>
                  </div>
                </li>
              }
            </ul>
          </section>
        }
        <p class="muted small">No code on your sheet? It was printed before codes were added. Print a new one from <a routerLink="/practice/hub">Practice</a>.</p>
      </section>
    </main>
  `,
  styles: [
    `
      .page { max-width: 520px; margin: 0 auto; padding: 24px 16px; }
      .card { background: #fff; border-radius: 18px; padding: 22px; box-shadow: 0 2px 14px rgba(15, 23, 42, 0.1); display: grid; gap: 12px; }
      h1 { margin: 0; font-size: 1.4rem; }
      form { display: grid; gap: 10px; }
      label { font-weight: 700; }
      .code { font-family: ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 1.6rem; letter-spacing: 0.15em; text-align: center; text-transform: uppercase; padding: 12px; border: 2px solid #cbd5e1; border-radius: 14px; }
      .code:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .btn { border: 0; border-radius: 12px; padding: 12px 16px; font-weight: 800; font-size: 1rem; cursor: pointer; }
      .btn.primary { background: #4f46e5; color: #fff; }
      .btn:disabled { opacity: 0.5; cursor: not-allowed; }
      .muted { color: #475569; margin: 0; }
      .small { font-size: 0.85rem; }
      a { color: #4f46e5; font-weight: 700; }
      .waiting { border-top: 1px solid #e2e8f0; padding-top: 12px; display: grid; gap: 8px; }
      .waiting h2 { margin: 0; font-size: 1.05rem; }
      .waiting ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
      .waiting li { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 12px; }
      .sheet-info { display: grid; gap: 2px; }
      .actions { display: flex; gap: 6px; }
      .small-btn { padding: 8px 12px; font-size: 0.9rem; }
      .btn.ghost { background: #f1f5f9; color: #334155; }
      .mono { font-family: ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace; letter-spacing: 0.05em; }
    `,
  ],
})
export class EnterPrintedAnswersPageComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly api = inject(LearningApiService);
  private readonly auth = inject(AuthService);

  /** Printed sheets the family said they'd type in later */
  readonly waiting = signal<PrintedSheetAwaitingAnswers[]>([]);

  ngOnInit(): void {
    const studentId = this.auth.getStoredStudentId();
    if (!studentId) return;
    // The list is a shortcut: without it the code box still works
    this.api.getPrintedSheetsAwaitingAnswers(studentId).subscribe({
      next: ({ sheets }) => this.waiting.set(sheets ?? []),
      error: () => undefined,
    });
  }

  openSheet(code: string): void {
    void this.router.navigate(['/practice/worksheet'], { queryParams: { code } });
  }

  /** Taken off the list; the code still works if they do it after all */
  dismiss(sheet: PrintedSheetAwaitingAnswers): void {
    this.waiting.update((list) => list.filter((item) => item.worksheetId !== sheet.worksheetId));
    this.api.markWorksheetPrinted(sheet.printCode, false).subscribe({
      error: () => this.waiting.update((list) => [sheet, ...list]),
    });
  }

  readonly code = signal('');
  /** 8 letters and numbers, shown as 7K3Q-M9XA */
  readonly ready = computed(() => this.code().replace('-', '').length === 8);

  setCode(typed: string): void {
    const clean = typed.toUpperCase().replace(CODE_LETTERS, '').slice(0, 8);
    this.code.set(clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean);
  }

  open(): void {
    if (!this.ready()) return;
    this.openSheet(this.code());
  }
}
