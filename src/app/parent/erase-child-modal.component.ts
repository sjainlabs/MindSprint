import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LearningApiService } from '../services/learning-api.service';

/**
 * "Delete all of [child]'s data": the parent's right to have everything about their child erased. The parent
 * types the child's name to confirm, because it can't be undone. "Remove child" is the gentler choice that keeps
 * the work; this one says so.
 */
@Component({
  selector: 'app-erase-child-modal',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="backdrop" (click)="close()">
      <section class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="erase-title" aria-describedby="erase-text" (click)="$event.stopPropagation()">
        <h2 id="erase-title">Delete all of <span translate="no">{{ first() }}</span>'s data?</h2>
        <div id="erase-text" class="text">
          <p>This <b>permanently deletes</b> everything we keep about <span translate="no">{{ first() }}</span>:</p>
          <ul>
            <li>their name, class, login code and your consent record</li>
            <li>every worksheet, test, answer and Daily Challenge</li>
            <li>skill check results, reports, AI reviews and the learning plan</li>
            <li>stars, rewards, flash cards and abacus progress</li>
            <li>links to teachers and family you shared reports with</li>
          </ul>
          <p class="warn">⚠️ It can't be undone. If you only want to stop <span translate="no">{{ first() }}</span> using the app for now, choose <b>Remove child</b> instead: that keeps the work.</p>
        </div>
        <label class="label" for="erase-confirm">Type <b translate="no">{{ name() }}</b> to confirm</label>
        <input id="erase-confirm" class="input" [value]="typed()" (input)="typed.set($any($event.target).value)" autocomplete="off" autocapitalize="off" spellcheck="false" />
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <div class="actions">
          <button type="button" class="keep" (click)="close()" [disabled]="busy()">Keep everything</button>
          <button type="button" class="delete" (click)="erase()" [disabled]="!matches() || busy()">{{ busy() ? 'Deleting…' : 'Delete forever' }}</button>
        </div>
        <p class="help">Questions first? <a routerLink="/contact" (click)="close()">Contact us</a>.</p>
      </section>
    </div>
  `,
  styles: [`
    .backdrop { position: fixed; inset: 0; z-index: 50; background: rgba(15, 23, 42, .55); display: grid; place-items: center; padding: 16px; }
    .sheet { width: min(460px, 100%); max-height: calc(100vh - 32px); overflow-y: auto; box-sizing: border-box; background: #fff; border-radius: 18px; padding: 20px; display: grid; gap: 10px; box-shadow: 0 20px 50px rgba(15, 23, 42, .3); }
    h2 { margin: 0; font-size: 1.2rem; color: #7f1d1d; }
    .text { color: #334155; line-height: 1.45; }
    .text p { margin: 0 0 6px; }
    .text ul { margin: 0 0 8px; padding-left: 20px; display: grid; gap: 2px; }
    .warn { padding: 10px; border-radius: 12px; background: #fef2f2; color: #7f1d1d; }
    .label { font-weight: 700; color: #0f172a; }
    .input { border: 2px solid #cbd5e1; border-radius: 12px; padding: 12px; font-size: 1rem; }
    .input:focus { outline: none; border-color: #dc2626; }
    .error { margin: 0; color: #b91c1c; font-weight: 700; }
    .actions { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
    button { border: 0; border-radius: 10px; padding: 11px 16px; font: inherit; font-weight: 800; cursor: pointer; }
    .keep { background: #e2e8f0; color: #0f172a; }
    .delete { background: #dc2626; color: #fff; }
    .delete:disabled { opacity: .45; cursor: default; }
    .help { margin: 0; font-size: .85rem; color: #64748b; }
  `],
})
export class EraseChildModalComponent {
  private readonly api = inject(LearningApiService);
  readonly child = input.required<{ id: string; name: string }>();
  readonly erased = output<void>();
  readonly closed = output<void>();

  readonly name = computed(() => this.child().name.trim());
  readonly first = computed(() => this.name().split(/\s+/)[0]);
  readonly typed = signal('');
  readonly matches = computed(() => this.typed().trim().toLocaleLowerCase() === this.name().toLocaleLowerCase());
  readonly busy = signal(false);
  readonly error = signal('');

  close(): void {
    if (!this.busy()) this.closed.emit();
  }

  async erase(): Promise<void> {
    if (!this.matches() || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.eraseStudent(this.child().id, this.typed().trim());
      this.erased.emit();
    } catch (error) {
      this.error.set(error instanceof Error && error.message ? error.message : "We couldn't delete it just now. Please try again.");
    } finally {
      this.busy.set(false);
    }
  }
}
