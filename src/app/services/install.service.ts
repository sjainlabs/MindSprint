import { Injectable, computed, signal } from '@angular/core';
import { inAppBrowser, isAppleMobile, isInstalled } from '../shared/device';

/** Chrome's install prompt, held until the parent taps "Get the app" */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Installing the app to the home screen. Started with the app, because Chrome and Edge announce once,
 * early, that the app can be installed: a button that starts listening later would miss it. On iPhone
 * and iPad there is no prompt, so "Get the app" opens the two Safari steps instead.
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  readonly apple = isAppleMobile();
  /** Inside another app's browser, which can't install: "Get the app" says to open a real browser */
  readonly inApp = inAppBrowser();
  readonly installed = signal(isInstalled());
  /** Chrome or Edge said it can install now */
  readonly canPrompt = signal(false);
  /** The install steps are open: Safari's on iPhone and iPad, or "open in your browser" inside another app */
  readonly showAppleSteps = signal(false);
  /** Something to offer on this device */
  readonly available = computed(() => !this.installed() && (this.canPrompt() || this.apple || this.inApp));

  private prompt: InstallPromptEvent | null = null;

  constructor() {
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.prompt = event as InstallPromptEvent;
      this.canPrompt.set(true);
    });
    window.addEventListener('appinstalled', () => {
      this.installed.set(true);
      this.canPrompt.set(false);
    });
  }

  /** The browser's own install prompt, or the Safari steps on Apple devices */
  async install(): Promise<void> {
    if (this.inApp && !this.prompt) {
      this.showAppleSteps.set(true);
    } else if (this.prompt) {
      await this.prompt.prompt();
      const { outcome } = await this.prompt.userChoice;
      this.prompt = null;
      this.canPrompt.set(false);
      if (outcome === 'accepted') this.installed.set(true);
    } else if (this.apple) {
      this.showAppleSteps.set(true);
    }
  }
}
