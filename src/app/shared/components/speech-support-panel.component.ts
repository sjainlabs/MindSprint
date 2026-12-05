import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DEFAULT_SPEECH, SpeechSupportService, normaliseSpeech, type SpeechSupport } from '../speech-support.service';

/**
 * Speaking help for one child, on their card on the parent dashboard. Saved on the child's record,
 * so it applies on any device they use, and only to them: other children keep the quick mic.
 */
@Component({
  selector: 'app-speech-support-panel',
  standalone: true,
  imports: [RouterLink],
  template: `
    <details class="speech" [open]="startOpen()">
      <summary>
        <span class="title">🗣️ Speaking help</span>
        @if (anyOn()) { <span class="on">On</span> }
        <span class="hint">For children who stammer or find speaking hard</span>
      </summary>
      <div class="body">
        <p class="intro">
          Speaking is always optional: what the 🎤 hears only fills the answer box for <span translate="no">{{ childName }}</span> to
          check, typing always works, and nothing is marked on how they speak. These apply only to <span translate="no">{{ childName }}</span>, on any device.
        </p>
        <label>
          <input type="checkbox" [checked]="s().takeMyTime" [disabled]="saving()" (change)="save('takeMyTime', $event)" />
          <span><strong>Take my time.</strong> The 🎤 waits through pauses and stops when they tap it again. Repeated or broken-off sounds ("f-f-four") count as one word.</span>
        </label>
        <label>
          <input type="checkbox" [checked]="s().slowVoice" [disabled]="saving()" (change)="save('slowVoice', $event)" />
          <span><strong>Slower reading voice</strong> for questions and guides read aloud.</span>
        </label>
        <label>
          <input type="checkbox" [checked]="!s().mic" [disabled]="saving()" (change)="save('mic', $event, true)" />
          <span><strong>Hide the 🎤</strong> if speaking answers frustrates them; they type instead.</span>
        </label>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <a class="note" routerLink="/speaking-help">📖 A note for parents: talking with a child who stammers, and when to see a speech therapist →</a>
      </div>
    </details>
  `,
  styles: [
    `
      .speech summary { list-style: none; cursor: pointer; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; min-height: 32px; }
      .speech summary::-webkit-details-marker { display: none; }
      .speech summary:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; border-radius: 6px; }
      .title { font-size: 0.9rem; font-weight: 800; color: #475569; }
      .title::after { content: ' ▸'; color: #6366f1; }
      .speech[open] .title::after { content: ' ▾'; }
      .on { font-size: 0.75rem; font-weight: 800; color: #166534; background: #dcfce7; border-radius: 999px; padding: 1px 8px; }
      .hint { font-size: 0.8rem; color: #64748b; }
      .body { display: grid; gap: 10px; padding-top: 10px; }
      .intro { margin: 0; color: #475569; font-size: 0.88rem; line-height: 1.5; }
      label { display: flex; gap: 10px; align-items: flex-start; font-size: 0.9rem; color: #1e293b; cursor: pointer; line-height: 1.45; }
      input { width: 20px; height: 20px; margin-top: 1px; flex: none; accent-color: #4f46e5; }
      .error { margin: 0; color: #b91c1c; font-size: 0.85rem; }
      .note { color: #4338ca; font-weight: 700; font-size: 0.88rem; text-decoration: none; line-height: 1.4; }
      .note:hover { text-decoration: underline; }
    `,
  ],
})
export class SpeechSupportPanelComponent implements OnChanges {
  private readonly support = inject(SpeechSupportService);

  @Input({ required: true }) studentId = '';
  @Input() childName = 'your child';
  @Input() initial: Partial<SpeechSupport> | undefined;

  readonly s = signal<SpeechSupport>({ ...DEFAULT_SPEECH });
  readonly saving = signal(false);
  readonly error = signal('');
  /** Opened at first when something is on, so a parent sees what applies; then left as they put it */
  readonly startOpen = signal(false);

  ngOnChanges(): void {
    this.s.set(normaliseSpeech(this.initial));
    this.startOpen.set(this.anyOn());
  }

  anyOn(): boolean {
    const s = this.s();
    return s.takeMyTime || s.slowVoice || !s.mic;
  }

  async save(key: keyof SpeechSupport, event: Event, inverted = false): Promise<void> {
    const box = event.target as HTMLInputElement;
    const value = inverted ? !box.checked : box.checked;
    const before = this.s();
    this.s.set({ ...before, [key]: value });
    this.saving.set(true);
    this.error.set('');
    try {
      this.s.set(await this.support.saveFor(this.studentId, { [key]: value }));
    } catch {
      this.s.set(before);
      box.checked = inverted ? !before[key] : before[key];
      this.error.set("Couldn't save that. Check your connection and try again.");
    } finally {
      this.saving.set(false);
    }
  }
}
