import { Component, HostListener, inject, signal } from '@angular/core';
import { InstallService } from '../../services/install.service';
import { isAndroid } from '../device';

type Where = 'iphone-bottom' | 'iphone-menu' | 'top-right' | 'none';

/**
 * "Get the app" where a website can't install itself:
 *  - iPhone and iPad: Safari's Share, Add to Home Screen, with a bouncing arrow at the Share button, so
 *    nobody has to hunt for it (bottom middle on iPhone, under ⋯ from Safari 26, top right on iPad and
 *    in Chrome on iPhone).
 *  - Inside another app's browser (Instagram, Facebook, the Google app...): open the page in a real
 *    browser first; on Android one tap does it.
 */
@Component({
  selector: 'app-apple-install-steps',
  standalone: true,
  template: `
    @if (install.showAppleSteps()) {
      <div class="backdrop" [class.top]="where === 'iphone-bottom' || where === 'iphone-menu'" (click)="close()">
        <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="apple-steps-title" (click)="$event.stopPropagation()">
          @if (install.inApp) {
            <h2 id="apple-steps-title">📲 Open this in your browser first</h2>
            <p class="why">You're in another app's browser, which can't add MindSprint-Math to your home screen.</p>
            @if (android) {
              <a class="done" [href]="chromeLink">Open in Chrome</a>
            } @else {
              <ol>
                <li><span class="num">1</span><span>Tap <strong>⋯</strong> or the <strong>Share</strong> button in this app.</span></li>
                <li><span class="num">2</span><span>Choose <strong>Open in Safari</strong> (or Open in browser).</span></li>
                <li><span class="num">3</span><span>Tap <strong>App</strong> at the top there.</span></li>
              </ol>
            }
            <button type="button" class="ghost" (click)="copyLink()">{{ copied() ? '✓ Link copied: paste it in your browser' : 'Copy the link' }}</button>
          } @else {
            <h2 id="apple-steps-title">📲 Add MindSprint-Math to your home screen</h2>
            <p class="why">One tap to open, full screen, and reminders when your child needs a nudge. Free, no App Store needed.</p>
            <ol>
              <li>
                <span class="num">1</span>
                <span>
                  @if (where === 'iphone-menu') { Tap <strong>⋯</strong> at the bottom right, then <strong>Share</strong> }
                  @else { Tap <strong>Share</strong> }
                  <svg class="sym" viewBox="0 0 24 24" aria-label="the Share symbol" role="img"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>
                  @if (where !== 'none') { where the arrow points. }
                </span>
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
          }
          <button type="button" class="done" (click)="close()">{{ install.inApp ? 'Close' : 'Got it' }}</button>
        </section>

        <!-- Points at the browser's own Share button, outside the page -->
        @if (!install.inApp && where !== 'none') {
          <div class="pointer" [class]="where" aria-hidden="true">
            <span class="label">{{ where === 'iphone-menu' ? '⋯ then Share' : 'Share' }}</span>
            <span class="arrow">{{ where === 'top-right' ? '⬆' : '⬇' }}</span>
          </div>
        }
      </div>
    }
  `,
  styles: [
    `
      .backdrop { position: fixed; inset: 0; z-index: 60; background: rgba(15, 23, 42, 0.55); display: grid; place-items: center; padding: 12px; }
      /* iPhone: the steps at the top, so the arrow to the toolbar at the bottom stays clear */
      .backdrop.top { place-items: start center; padding-top: max(12px, env(safe-area-inset-top)); }
      .sheet { width: min(460px, 100%); background: #fff; border-radius: 20px; padding: 18px; display: grid; gap: 10px; color: #1e1b4b; box-shadow: 0 20px 50px rgba(15, 23, 42, 0.3); }
      h2 { margin: 0; font-size: 1.15rem; font-weight: 800; }
      .why { margin: 0; color: #475569; font-size: 0.95rem; }
      ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
      li { display: flex; gap: 12px; align-items: flex-start; line-height: 1.45; }
      .num { flex: none; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #eef2ff; color: #3730a3; font-weight: 800; }
      .sym { display: inline-block; width: 22px; height: 22px; vertical-align: -5px; color: #2563eb; margin: 0 2px; }
      .done { display: grid; place-items: center; min-height: 48px; border: 0; border-radius: 14px; background: #2563eb; color: #fff; font: inherit; font-weight: 800; cursor: pointer; text-decoration: none; }
      .ghost { min-height: 44px; border: 2px solid #c7d2fe; border-radius: 14px; background: #fff; color: #1e3a8a; font: inherit; font-weight: 800; cursor: pointer; }
      .done:focus-visible, .ghost:focus-visible { outline: 3px solid #93c5fd; outline-offset: 2px; }

      .pointer { position: fixed; display: grid; justify-items: center; gap: 2px; color: #fff; pointer-events: none; }
      .pointer .label { padding: 4px 12px; border-radius: 999px; background: #2563eb; font-weight: 900; font-size: 0.95rem; box-shadow: 0 6px 16px rgba(0, 0, 0, 0.3); }
      .pointer .arrow { font-size: 2.6rem; line-height: 1; text-shadow: 0 4px 12px rgba(0, 0, 0, 0.35); animation: down 1s ease-in-out infinite; }
      .pointer.iphone-bottom { left: 50%; bottom: max(6px, env(safe-area-inset-bottom)); transform: translateX(-50%); }
      .pointer.iphone-menu { right: 10px; bottom: max(6px, env(safe-area-inset-bottom)); }
      .pointer.top-right { right: 14px; top: 8px; grid-auto-flow: row; }
      .pointer.top-right .arrow { order: -1; animation-name: up; }
      @keyframes down { 50% { transform: translateY(8px); } }
      @keyframes up { 50% { transform: translateY(-8px); } }
      @media (prefers-reduced-motion: reduce) { .pointer .arrow { animation: none; } }
    `,
  ],
})
export class AppleInstallStepsComponent {
  readonly install = inject(InstallService);
  readonly android = isAndroid();
  readonly copied = signal(false);
  readonly where: Where = shareButtonPlace(navigator.userAgent, navigator.maxTouchPoints);

  /** Asks Android to open this page in Chrome, out of the app it was opened in */
  readonly chromeLink = `intent://${location.host}${location.pathname}${location.search}${location.hash}#Intent;scheme=https;package=com.android.chrome;end`;

  async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(location.href);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  close(): void {
    this.install.showAppleSteps.set(false);
    this.copied.set(false);
  }
}

/** Where the browser's Share button is, for the arrow */
export function shareButtonPlace(userAgent: string, maxTouchPoints: number): Where {
  const ipad = /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  // Chrome on iPhone and iPad: Share is in the address bar, top right
  if (/CriOS/.test(userAgent)) return 'top-right';
  // Other browsers on Apple devices put it in different places: no arrow, just the steps
  if (/FxiOS|EdgiOS|OPiOS/.test(userAgent)) return 'none';
  if (ipad) return 'top-right';
  if (!/iPhone|iPod/.test(userAgent)) return 'none';
  // Safari 26 on iPhone moved Share under ⋯ at the bottom right
  const version = Number(/Version\/(\d+)/.exec(userAgent)?.[1] ?? 0);
  return version >= 26 ? 'iphone-menu' : 'iphone-bottom';
}
