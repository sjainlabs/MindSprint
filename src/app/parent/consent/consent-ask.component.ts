import { Component, computed, inject, input, output, signal } from '@angular/core';
import { LearningApiService } from '../../services/learning-api.service';
import { consentAnswer } from '../../shared/parental-consent';
import { ConsentDetailsComponent } from './consent-details.component';

/** "Mia", "Mia and Zoe", "Mia, Zoe and Aarav" */
export const namesInWords = (names: string[]): string =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/**
 * The one-time ask for children added before consent was asked on Add child: one tick box for all of them, shown
 * at the top of the dashboard until the parent agrees. It doesn't block anything else.
 */
@Component({
  selector: 'app-consent-ask',
  standalone: true,
  imports: [ConsentDetailsComponent],
  template: `
    <section class="ask" aria-labelledby="consent-ask-title">
      <h2 id="consent-ask-title">🔒 One quick check about <span translate="no">{{ names() }}</span></h2>
      <label class="tick">
        <input type="checkbox" [checked]="agreed()" (change)="agreed.set($any($event.target).checked)" />
        <span>I am <span translate="no">{{ names() }}</span>'s parent or guardian, and I agree that MindSprint can keep their name, class and maths work to make their practice and reports.</span>
      </label>
      <app-consent-details />
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <button type="button" class="confirm" [disabled]="!agreed() || saving()" (click)="confirm()">{{ saving() ? 'Saving…' : 'Confirm' }}</button>
    </section>
  `,
  styles: [`
    .ask { display: grid; gap: 10px; padding: 14px; border-radius: 16px; background: #eff6ff; border: 2px solid #bfdbfe; margin-bottom: 12px; }
    h2 { margin: 0; font-size: 1.05rem; color: #0f172a; }
    .tick { display: flex; gap: 10px; align-items: flex-start; color: #0f172a; line-height: 1.4; cursor: pointer; }
    .tick input { width: 22px; height: 22px; flex: none; margin: 1px 0 0; accent-color: #2563eb; }
    .confirm { justify-self: start; min-height: 44px; padding: 0 20px; border: 0; border-radius: 12px; background: #2563eb; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
    .confirm:disabled { opacity: .55; cursor: default; }
    .error { margin: 0; color: #b91c1c; font-weight: 700; }
  `],
})
export class ConsentAskComponent {
  private readonly api = inject(LearningApiService);
  readonly children = input.required<{ id: string; name: string }[]>();
  readonly confirmed = output<string[]>();
  readonly names = computed(() => namesInWords(this.children().map((child) => child.name.trim().split(/\s+/)[0])));
  readonly agreed = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');

  async confirm(): Promise<void> {
    if (!this.agreed() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const ids = this.children().map((child) => child.id);
    try {
      await this.api.saveParentalConsent(ids, consentAnswer());
      this.confirmed.emit(ids);
    } catch {
      this.error.set("We couldn't save that just now. Please try again.");
    } finally {
      this.saving.set(false);
    }
  }
}
