import { Component, inject, input, signal } from '@angular/core';
import { InstallService } from '../../services/install.service';

/**
 * "Get the app": what installing gives a parent, and one button. Chrome and Edge open their install
 * prompt; iPhone and iPad open the Safari steps. Hidden once installed, on browsers that can't install,
 * or for a month after "Not now".
 */
@Component({
  selector: 'app-install-app',
  standalone: true,
  template: `
    @if (install.available() && !hidden()) {
      <section class="install" [class.compact]="compact()" aria-labelledby="install-title">
        <img class="app-icon" src="icons/icon-192.png" alt="" width="56" height="56" />
        <div class="text">
          <h2 id="install-title">Get the MindSprint-Math app</h2>
          <ul>
            <li>Opens in one tap from your home screen</li>
            <li>Reminders when your child needs a nudge</li>
            <li>Free, and no app store needed</li>
          </ul>
        </div>
        <div class="actions">
          <button type="button" class="go" (click)="install.install()">📲 {{ install.apple ? 'Show me how' : 'Install the app' }}</button>
          <button type="button" class="later" (click)="hide()">Not now</button>
        </div>
      </section>
    }
  `,
  styles: [
    `
      .install { display: flex; align-items: center; gap: 12px 16px; flex-wrap: wrap; padding: 14px 16px; border-radius: 18px; background: linear-gradient(135deg, #eff6ff, #f5f3ff); border: 2px solid #c7d2fe; color: #1e1b4b; }
      .app-icon { width: 56px; height: 56px; border-radius: 14px; flex: none; box-shadow: 0 6px 14px rgba(79, 70, 229, 0.3); }
      .text { flex: 1 1 220px; display: grid; gap: 4px; }
      h2 { margin: 0; font-size: 1.05rem; font-weight: 800; }
      ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; font-size: 0.92rem; color: #334155; }
      li::before { content: '✓ '; color: #059669; font-weight: 800; }
      .actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .go { min-height: 46px; padding: 0 18px; border: 0; border-radius: 14px; background: #2563eb; color: #fff; font: inherit; font-weight: 800; cursor: pointer; box-shadow: 0 8px 18px rgba(37, 99, 235, 0.3); }
      .later { min-height: 44px; padding: 0 10px; border: 0; background: none; color: #475569; font: inherit; font-weight: 700; cursor: pointer; }
      .compact ul { display: none; }
      .go:focus-visible, .later:focus-visible { outline: 3px solid #93c5fd; outline-offset: 2px; }
    `,
  ],
})
export class InstallAppComponent {
  readonly install = inject(InstallService);
  readonly compact = input(false);
  readonly hidden = signal(dismissed());

  /** "Not now": not shown again on this device for a month; the header button stays */
  hide(): void {
    this.hidden.set(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + 30 * 86_400_000));
    } catch {
      // Hidden for this visit only
    }
  }
}

const DISMISS_KEY = 'mindsprint.installHiddenUntil';
const dismissed = (): boolean => {
  try {
    return Number(localStorage.getItem(DISMISS_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
};
