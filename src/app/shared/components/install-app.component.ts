import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { isAppleMobile, isInstalled } from '../../services/reminders.service';

/** Chrome's install prompt, held until the parent taps Install */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * "Install the app": on Android and desktop Chrome or Edge it opens the browser's install prompt; on
 * iPhone and iPad (where Apple allows no button) it shows the two taps to add it to the home screen.
 * Hidden when the app is already installed, or the browser can't install it.
 */
@Component({
  selector: 'app-install-app',
  standalone: true,
  template: `
    @if (mode() !== 'hidden') {
      <div class="install" [class.compact]="compact()">
        <span class="icon" aria-hidden="true">📲</span>
        <div class="text">
          <strong>Install MindSprint-Math on this {{ apple ? 'device' : 'phone or computer' }}</strong>
          @if (mode() === 'apple') {
            <span>In Safari, tap <span class="share" aria-label="the Share button">Share ⬆️</span> then <strong>Add to Home Screen</strong>. It opens full screen, like an app.</span>
          } @else {
            <span>One tap: it gets its own icon and opens full screen. Updates come by themselves.</span>
          }
        </div>
        @if (mode() === 'prompt') {
          <button type="button" class="go" (click)="install()">Install</button>
        }
        <button type="button" class="close" aria-label="Hide this" (click)="hide()">✕</button>
      </div>
    }
  `,
  styles: [
    `
      .install { display: flex; align-items: center; gap: 10px 12px; flex-wrap: wrap; padding: 12px 14px; border-radius: 14px; background: #ecfdf5; border: 2px solid #a7f3d0; color: #064e3b; }
      .install.compact { padding: 10px 12px; }
      .icon { font-size: 1.5rem; }
      .text { flex: 1 1 220px; display: grid; gap: 2px; font-size: 0.92rem; }
      .text strong { font-size: 0.98rem; }
      .share { white-space: nowrap; font-weight: 700; }
      .go { min-height: 44px; padding: 0 18px; border: 0; border-radius: 12px; background: #059669; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
      .close { min-width: 36px; min-height: 36px; border: 0; background: transparent; color: #065f46; font-size: 1rem; cursor: pointer; border-radius: 8px; }
      .go:focus-visible, .close:focus-visible { outline: 3px solid #34d399; outline-offset: 2px; }
    `,
  ],
})
export class InstallAppComponent implements OnInit {
  readonly compact = input(false);
  readonly mode = signal<'hidden' | 'prompt' | 'apple'>('hidden');
  readonly apple = isAppleMobile();
  private prompt: InstallPromptEvent | null = null;
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    if (isInstalled() || dismissed()) return;
    if (this.apple) {
      this.mode.set('apple');
      return;
    }
    // Chrome and Edge announce that the app can be installed; other browsers never do, and stay hidden
    const ready = (event: Event) => {
      event.preventDefault();
      this.prompt = event as InstallPromptEvent;
      this.mode.set('prompt');
    };
    const installed = () => this.mode.set('hidden');
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', installed);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('beforeinstallprompt', ready);
      window.removeEventListener('appinstalled', installed);
    });
  }

  async install(): Promise<void> {
    if (!this.prompt) return;
    await this.prompt.prompt();
    const { outcome } = await this.prompt.userChoice;
    this.prompt = null;
    if (outcome === 'accepted') this.mode.set('hidden');
  }

  /** "✕": not shown again on this device for a month */
  hide(): void {
    this.mode.set('hidden');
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
