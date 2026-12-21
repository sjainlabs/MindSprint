import { Component, HostListener, inject } from '@angular/core';
import { InstallService } from '../../services/install.service';

/**
 * iPhone and iPad have no install button a website can show, so "Get the app" opens these steps:
 * Share, Add to Home Screen, then open it from the home screen. Drawn with the same symbols Safari uses.
 */
@Component({
  selector: 'app-apple-install-steps',
  standalone: true,
  template: `
    @if (install.showAppleSteps()) {
      <div class="backdrop" (click)="close()">
        <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="apple-steps-title" (click)="$event.stopPropagation()">
          <h2 id="apple-steps-title">📲 Add MindSprint-Math to your home screen</h2>
          <p class="why">One tap to open, full screen, and reminders when your child needs a nudge. Free, no App Store needed.</p>
          <ol>
            <li>
              <span class="num">1</span>
              <span>Tap <strong>Share</strong>
                <svg class="sym" viewBox="0 0 24 24" aria-label="the Share symbol" role="img"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>
                {{ ipad ? 'at the top of Safari' : 'at the bottom of Safari' }}.</span>
            </li>
            <li>
              <span class="num">2</span>
              <span>Scroll down and tap <strong>Add to Home Screen</strong>
                <svg class="sym" viewBox="0 0 24 24" aria-label="the Add symbol" role="img"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>, then <strong>Add</strong>.</span>
            </li>
            <li>
              <span class="num">3</span>
              <span>Open <strong>MindSprint</strong> from your home screen. Sign in once more the first time.</span>
            </li>
          </ol>
          <button type="button" class="done" (click)="close()">Got it</button>
        </section>
      </div>
    }
  `,
  styles: [
    `
      .backdrop { position: fixed; inset: 0; z-index: 60; background: rgba(15, 23, 42, 0.5); display: grid; place-items: end center; padding: 12px; }
      @media (min-width: 640px) { .backdrop { place-items: center; } }
      .sheet { width: min(460px, 100%); background: #fff; border-radius: 20px; padding: 20px; display: grid; gap: 12px; color: #1e1b4b; box-shadow: 0 20px 50px rgba(15, 23, 42, 0.3); }
      h2 { margin: 0; font-size: 1.2rem; font-weight: 800; }
      .why { margin: 0; color: #475569; }
      ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
      li { display: flex; gap: 12px; align-items: flex-start; line-height: 1.5; }
      .num { flex: none; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #eef2ff; color: #3730a3; font-weight: 800; }
      .sym { display: inline-block; width: 22px; height: 22px; vertical-align: -5px; color: #2563eb; margin: 0 2px; }
      .done { min-height: 48px; border: 0; border-radius: 14px; background: #2563eb; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
      .done:focus-visible { outline: 3px solid #93c5fd; outline-offset: 2px; }
    `,
  ],
})
export class AppleInstallStepsComponent {
  readonly install = inject(InstallService);
  /** iPads show Share at the top; iPhones at the bottom */
  readonly ipad = /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  @HostListener('document:keydown.escape')
  close(): void {
    this.install.showAppleSteps.set(false);
  }
}
