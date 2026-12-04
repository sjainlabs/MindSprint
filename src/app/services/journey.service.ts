import { DestroyRef, Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../environments/environment';
import { auth } from '../firebase/firebase.config';
import { AuthService } from './auth.service';

export interface JourneyEvent {
  name: string;
  path?: string;
  at: string;
}

const FLUSH_MS = 10_000;
const MAX_BATCH = 25;

/**
 * The user journey: every page opened (and any key action passed to track()), sent to /api/journey in
 * small batches for the server log. Only page paths go, never query strings (sheet codes live there)
 * or anything typed. Nothing is sent for visitors who aren't signed in.
 */
@Injectable({ providedIn: 'root' })
export class JourneyService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly url = `${environment.apiUrl}/journey`;
  private queue: JourneyEvent[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const router = inject(Router);
    const sub = router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd)).subscribe((event) => this.track('page', event.urlAfterRedirects));
    const onHide = () => this.flushOnExit();
    window.addEventListener('pagehide', onHide);
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      window.removeEventListener('pagehide', onHide);
    });
  }

  /** A key action, like 'worksheet.printed'; lower case letters, numbers and . _ : - */
  track(name: string, path: string = location.hash.replace(/^#/, '') || '/'): void {
    this.queue.push({ name, path: path.split(/[?#]/)[0], at: new Date().toISOString() });
    if (this.queue.length >= MAX_BATCH) this.flush();
    else this.timer ??= setTimeout(() => this.flush(), FLUSH_MS);
  }

  private signedIn(): boolean {
    return !!this.authService.getStudentSession() || !!auth.currentUser;
  }

  private take(): JourneyEvent[] {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const events = this.queue.splice(0, MAX_BATCH);
    return this.signedIn() ? events : [];
  }

  flush(): void {
    const events = this.take();
    if (!events.length) return;
    // The journey is best effort: a lost batch is never worth an error on screen
    this.http.post(this.url, { events }).subscribe({ error: () => undefined });
    if (this.queue.length) this.timer ??= setTimeout(() => this.flush(), FLUSH_MS);
  }

  /** The tab is closing: keepalive lets the last batch go out (a child's session header only) */
  private flushOnExit(): void {
    const session = this.authService.getStudentSession();
    const events = this.take();
    if (!events.length || !session) return;
    void fetch(this.url, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', 'X-Student-Session': session },
      body: JSON.stringify({ events }),
    }).catch(() => undefined);
  }
}
