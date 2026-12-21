import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Where reminders stand on this device:
 *   unsupported    this browser can't show web notifications
 *   needs-install  iPhone or iPad: notifications only work once the app is on the home screen
 *   server-off     the server has no keys set, so reminders are switched off for everyone
 *   blocked        the parent said no to notifications; only the browser's settings can undo it
 *   off | on
 */
export type ReminderState = 'loading' | 'unsupported' | 'needs-install' | 'server-off' | 'blocked' | 'off' | 'on';

/** iPhones, and iPads, which call themselves a Mac but have a touch screen */
export const isAppleMobile = (nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean =>
  /iPad|iPhone|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);

/** Opened from the home screen rather than in a browser tab */
export const isInstalled = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * Phone reminders for parents (a child who hasn't started, a break in practice, an AI suggestion
 * waiting). Turned on per device: the browser's push subscription goes to the server, which sends at
 * most one reminder per child, in the parent's early evening.
 */
@Injectable({ providedIn: 'root' })
export class RemindersService {
  private readonly http = inject(HttpClient);
  private readonly push = inject(SwPush);
  private readonly api = `${environment.apiUrl}/notifications`;

  readonly state = signal<ReminderState>('loading');
  private publicKey: string | null = null;

  async load(): Promise<void> {
    if (typeof Notification === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      this.state.set(isAppleMobile() && !isInstalled() ? 'needs-install' : 'unsupported');
      return;
    }
    if (!this.push.isEnabled) {
      // Push exists but the app's service worker isn't running (a local build, or a private window)
      this.state.set(isAppleMobile() && !isInstalled() ? 'needs-install' : 'unsupported');
      return;
    }
    try {
      this.publicKey = (await firstValueFrom(this.http.get<{ publicKey: string | null }>(`${this.api}/public-key`))).publicKey;
    } catch {
      this.publicKey = null;
    }
    if (!this.publicKey) {
      this.state.set('server-off');
      return;
    }
    if (Notification.permission === 'denied') {
      this.state.set('blocked');
      return;
    }
    const current = await firstValueFrom(this.push.subscription);
    this.state.set(current ? 'on' : 'off');
  }

  /** Asks the browser, then tells the server; the parent's time zone decides when reminders arrive */
  async turnOn(): Promise<void> {
    if (!this.publicKey) return;
    try {
      const subscription = await this.push.requestSubscription({ serverPublicKey: this.publicKey });
      await firstValueFrom(this.http.post(`${this.api}/subscribe`, {
        subscription: subscription.toJSON(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }));
      this.state.set('on');
    } catch (error) {
      this.state.set(Notification.permission === 'denied' ? 'blocked' : 'off');
      if (Notification.permission !== 'denied') throw error;
    }
  }

  async turnOff(): Promise<void> {
    const current = await firstValueFrom(this.push.subscription);
    if (current) {
      await firstValueFrom(this.http.post(`${this.api}/unsubscribe`, { endpoint: current.endpoint })).catch(() => undefined);
      await this.push.unsubscribe().catch(() => undefined);
    }
    this.state.set('off');
  }

  /** "Send me a test", so the parent sees one arrive */
  async sendTest(): Promise<number> {
    const result = await firstValueFrom(this.http.post<{ delivered: number }>(`${this.api}/test`, {}));
    return result.delivered;
  }
}
