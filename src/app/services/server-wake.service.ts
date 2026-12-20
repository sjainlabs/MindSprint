import { Injectable, signal } from '@angular/core';

/**
 * The backend sleeps when nobody has used it for a while and takes up to a minute to wake. While a
 * request is being retried for that reason, `waking` is true and the app shows a short note.
 */
@Injectable({ providedIn: 'root' })
export class ServerWakeService {
  private pending = 0;
  readonly waking = signal(false);

  start(): void {
    this.pending += 1;
    this.waking.set(true);
  }

  stop(): void {
    this.pending = Math.max(0, this.pending - 1);
    if (!this.pending) this.waking.set(false);
  }
}
