import { Component, OnInit, inject, signal } from '@angular/core';
import { RemindersService } from '../services/reminders.service';

/**
 * The parent's switch for phone reminders on this device, with what they'll get and when. Says plainly
 * when it can't work here (an iPhone or iPad needs the app on the home screen first) instead of a dead switch.
 */
@Component({
  selector: 'app-reminders-card',
  standalone: true,
  template: `
    @switch (reminders.state()) {
      @case ('off') {
        <section class="card">
          <span class="icon" aria-hidden="true">🔔</span>
          <div class="text">
            <strong>Get reminders on this device</strong>
            <span>When a child hasn't started or has had a break, and when a new AI suggestion is waiting. At most one a day per child, in the early evening.</span>
          </div>
          <button type="button" class="go" [disabled]="busy()" (click)="turnOn()">{{ busy() ? 'Turning on…' : 'Turn on' }}</button>
        </section>
      }
      @case ('on') {
        <!-- On: one quiet line; the options wait behind ⋯ -->
        <section class="slim">
          <span class="on-label" title="At most one a day per child, in the early evening">🔔 Reminders on <span class="tick" aria-hidden="true">✓</span></span>
          @if (optionsOpen()) {
            <button type="button" class="mini" [disabled]="busy()" (click)="test()">Send a test</button>
            <button type="button" class="mini" [disabled]="busy()" (click)="turnOff()">Turn off</button>
          }
          <button type="button" class="more" [attr.aria-expanded]="optionsOpen()" aria-label="Reminder options" title="Reminder options" (click)="optionsOpen.set(!optionsOpen())">⋯</button>
          @if (note()) { <span class="note" role="status">{{ note() }}</span> }
        </section>
      }
      @case ('needs-install') {
        <section class="card muted">
          <span class="icon" aria-hidden="true">🔔</span>
          <div class="text">
            <strong>Reminders on iPhone and iPad</strong>
            <span>Add MindSprint-Math to your home screen first (Share, then Add to Home Screen), open it from there, and turn reminders on here.</span>
          </div>
        </section>
      }
      @case ('blocked') {
        <section class="card muted">
          <span class="icon" aria-hidden="true">🔕</span>
          <div class="text">
            <strong>Notifications are blocked for this site</strong>
            <span>To get reminders, allow notifications in this browser's site settings, then come back.</span>
          </div>
        </section>
      }
    }
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
  `,
  styles: [
    `
      :host { display: block; }
      .card { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 12px; padding: 12px 14px; border-radius: 14px; background: #fff; border: 2px solid #c7d2fe; }
      .card.muted { border-color: #e2e8f0; background: #f8fafc; }
      .icon { font-size: 1.4rem; }
      .text { flex: 1 1 240px; display: grid; gap: 2px; font-size: 0.92rem; color: #475569; }
      .text strong { color: #1e1b4b; font-size: 0.98rem; }
      .go { min-height: 44px; padding: 0 18px; border: 0; border-radius: 12px; background: #4f46e5; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
      .go:disabled { opacity: 0.6; }
      .go:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
      .slim { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; font-size: 0.88rem; color: #475569; }
      .on-label { font-weight: 700; color: #166534; }
      .tick { color: #16a34a; }
      .more { width: 32px; height: 32px; border: 0; border-radius: 50%; background: #f1f5f9; color: #475569; font: inherit; font-weight: 900; cursor: pointer; line-height: 1; }
      .more[aria-expanded='true'] { background: #e0e7ff; color: #3730a3; }
      .mini { min-height: 32px; padding: 0 10px; border: 1px solid #cbd5e1; border-radius: 999px; background: #fff; color: #334155; font: inherit; font-size: 0.82rem; font-weight: 700; cursor: pointer; }
      .mini:disabled { opacity: 0.6; }
      .more:focus-visible, .mini:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
      .note { flex-basis: 100%; font-size: 0.82rem; }
      .error { margin: 6px 0 0; color: #b91c1c; font-size: 0.9rem; }
    `,
  ],
})
export class RemindersCardComponent implements OnInit {
  readonly reminders = inject(RemindersService);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly note = signal('');
  readonly optionsOpen = signal(false);

  ngOnInit(): void {
    void this.reminders.load();
  }

  async turnOn(): Promise<void> {
    await this.run(async () => {
      await this.reminders.turnOn();
      if (this.reminders.state() === 'on') this.note.set('Turned on. Tap ⋯ to send yourself a test.');
    }, "Couldn't turn reminders on. Please try again.");
  }

  async turnOff(): Promise<void> {
    await this.run(async () => {
      await this.reminders.turnOff();
      this.optionsOpen.set(false);
      this.note.set('');
    }, "Couldn't turn reminders off. Please try again.");
  }

  async test(): Promise<void> {
    await this.run(async () => {
      const delivered = await this.reminders.sendTest();
      this.note.set(delivered ? 'Test sent: it should appear in a few seconds.' : 'No device got it. Try turning reminders off and on again.');
    }, "Couldn't send a test. Please try again.");
  }

  private async run(work: () => Promise<void>, failure: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await work();
    } catch {
      this.error.set(failure);
    } finally {
      this.busy.set(false);
    }
  }
}
