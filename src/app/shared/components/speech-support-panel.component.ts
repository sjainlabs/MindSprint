import { Component, inject } from '@angular/core';
import { SpeechSupportService, type SpeechSupport } from '../speech-support.service';

/** Parent-facing switches for children with speech difficulties; saved on this device */
@Component({
  selector: 'app-speech-support-panel',
  standalone: true,
  template: `
    <section class="speech" aria-labelledby="speech-title">
      <h2 id="speech-title">🗣️ Speaking help</h2>
      <p class="intro">
        For children who stammer, speak slowly or find some sounds hard. Speaking is always optional: what the 🎤 hears only fills
        the answer box for your child to check, and typing always works. Nothing is marked on how they speak.
      </p>
      <label>
        <input type="checkbox" [checked]="s().takeMyTime" (change)="set('takeMyTime', $event)" />
        <span><strong>Take my time.</strong> The 🎤 waits through pauses and stops when your child taps it again. Repeated or broken-off sounds ("f-f-four") count as one word.</span>
      </label>
      <label>
        <input type="checkbox" [checked]="s().slowVoice" (change)="set('slowVoice', $event)" />
        <span><strong>Slower reading voice</strong> for questions and guides read aloud.</span>
      </label>
      <label>
        <input type="checkbox" [checked]="!s().mic" (change)="setMicOff($event)" />
        <span><strong>Hide the 🎤</strong> if speaking answers frustrates your child; they type instead.</span>
      </label>
      <p class="note">Saved on this device. Set it on the phone or tablet your child uses.</p>
    </section>
  `,
  styles: [
    `
      .speech { display: grid; gap: 10px; }
      h2 { margin: 0; font-size: 1.1rem; }
      .intro, .note { margin: 0; color: #475569; font-size: 0.9rem; }
      .note { font-size: 0.8rem; color: #64748b; }
      label { display: flex; gap: 10px; align-items: flex-start; font-size: 0.92rem; color: #1e293b; cursor: pointer; }
      input { width: 20px; height: 20px; margin-top: 2px; flex: none; accent-color: #4f46e5; }
    `,
  ],
})
export class SpeechSupportPanelComponent {
  private readonly support = inject(SpeechSupportService);
  readonly s = this.support.settings;

  set(key: Exclude<keyof SpeechSupport, 'mic'>, event: Event): void {
    this.support.set(key, (event.target as HTMLInputElement).checked);
  }

  setMicOff(event: Event): void {
    this.support.set('mic', !(event.target as HTMLInputElement).checked);
  }
}
