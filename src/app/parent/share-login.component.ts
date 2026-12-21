import { Component, computed, input, signal } from '@angular/core';

/** The sign-in link for a child: opening it fills in their code and signs them in */
export const loginLink = (code: string, base: string = location.origin + location.pathname): string =>
  `${base.replace(/#.*$/, '')}#/auth/access-code?code=${encodeURIComponent(code)}`;

/** What the parent sends: friendly, and still works if the link can't be tapped */
export const loginMessage = (childName: string, code: string, link: string): string =>
  `Hi ${childName}! Your MindSprint-Math maths practice is ready. Tap this link to start: ${link}\n` +
  `(Or open the site, tap "I'm a student" and type your code: ${code})`;

/**
 * "Send to your child's device": the sign-in link to share (WhatsApp or the phone's share sheet) or
 * copy, with the code shown for typing it in by hand.
 */
@Component({
  selector: 'app-share-login',
  standalone: true,
  template: `
    <div class="share">
      @if (showCode()) {
        <p class="code-line">Login code <span class="code" translate="no">{{ code() }}</span></p>
      }
      <div class="buttons">
        @if (canShare) {
          <button type="button" class="share-btn" (click)="share()">📤 Send link</button>
        } @else {
          <a class="share-btn" [href]="whatsApp()" target="_blank" rel="noopener noreferrer">💬 Send on WhatsApp</a>
        }
        <button type="button" class="copy-btn" (click)="copy()">{{ copied() ? '✓ Copied' : '📋 Copy message' }}</button>
      </div>
      <p class="status" role="status">{{ copied() ? 'Copied. Paste it into a message to ' + childName() + '.' : '' }}</p>
    </div>
  `,
  styles: [
    `
      .share { display: grid; gap: 8px; }
      .code-line { margin: 0; color: #334155; font-weight: 700; }
      .code { font-size: 1.2rem; letter-spacing: 0.12em; font-weight: 800; color: #1e1b4b; margin-left: 6px; }
      .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
      .share-btn, .copy-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 14px; border-radius: 12px; font: inherit; font-weight: 800; text-decoration: none; cursor: pointer; }
      .share-btn { border: 0; background: #16a34a; color: #fff; }
      .copy-btn { border: 2px solid #c7d2fe; background: #fff; color: #1e3a8a; }
      .share-btn:focus-visible, .copy-btn:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .status { margin: 0; min-height: 1em; font-size: 0.85rem; color: #15803d; }
      .status:empty { display: none; }
    `,
  ],
})
export class ShareLoginComponent {
  readonly code = input.required<string>();
  readonly childName = input('your child');
  /** Off where the code is already shown large */
  readonly showCode = input(true);

  /** Phones and some browsers can share straight to WhatsApp, Messages and the rest */
  readonly canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  readonly copied = signal(false);

  readonly link = computed(() => loginLink(this.code()));
  readonly message = computed(() => loginMessage(this.childName(), this.code(), this.link()));
  readonly whatsApp = computed(() => `https://wa.me/?text=${encodeURIComponent(this.message())}`);

  async share(): Promise<void> {
    try {
      await navigator.share({ title: 'MindSprint-Math', text: this.message() });
    } catch {
      // Closed the share sheet, or sharing failed: copying still works
    }
  }

  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.message());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 4000);
    } catch {
      // No clipboard access (old browser or not allowed): the code is on screen to type
    }
  }
}
