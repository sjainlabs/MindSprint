import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, defer, finalize, from, retry, switchMap, throwError, timer } from 'rxjs';
import { environment } from '../../environments/environment';
import { auth } from '../firebase/firebase.config';
import { AuthService } from './auth.service';
import { ServerWakeService } from './server-wake.service';

export const STUDENT_SESSION_HEADER = 'X-Student-Session';
/** /auth/access-code?expired=1 asks the child to enter their code again */
export const SESSION_EXPIRED_QUERY = 'expired';
const SESSION_REQUIRED = 'STUDENT_SESSION_REQUIRED';
/** The backend could not check access just now (a passing database error): safe to send again */
const TRY_AGAIN = 'TRY_AGAIN';

/**
 * The backend only shows a student's work to the child, their parent or a linked teacher. So every API
 * call carries the child's session from their access-code login and, when a parent or teacher is signed
 * in, their Firebase ID token. This is the only place the token is added: services never set it
 * themselves, so it is always fresh. The analyst pages send their own code instead and are left alone.
 *
 * Children logged in before sessions existed have none: the first refused call sends them back to the
 * access-code page to log in once more.
 */
const authReady = (): Promise<void> =>
  typeof auth.authStateReady === 'function' ? auth.authStateReady().catch(() => undefined) : Promise.resolve();

/** Waits between tries while the server wakes from sleep: about a minute in all */
export const WAKE_DELAYS_MS = [2_000, 4_000, 8_000, 15_000, 15_000, 15_000];

const errorCode = (err: unknown): string | null => (err instanceof HttpErrorResponse ? err.error?.error?.code ?? null : null);

/**
 * A sleeping or restarting server answers with no response (0) or a gateway error, before our code
 * runs, so the request can be sent again. POST and PATCH may change things, so they are sent again
 * only when the backend said it stopped before doing anything (TRY_AGAIN). Offline, nothing is
 * retried: the pages try again when the connection comes back.
 */
export const canRetryForWake = (err: unknown, method: string, online = typeof navigator === 'undefined' || navigator.onLine): boolean => {
  if (!(err instanceof HttpErrorResponse) || !online) return false;
  if (errorCode(err) === TRY_AGAIN) return true;
  const idempotent = ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS'].includes(method.toUpperCase());
  return idempotent && [0, 502, 503, 504].includes(err.status);
};

export const studentAccessInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl) || req.url.startsWith(`${environment.apiUrl}/analyst`)) {
    return next(req);
  }

  const authService = inject(AuthService);
  const router = inject(Router);
  const wake = inject(ServerWakeService);

  // On a fresh page load Firebase restores the parent's sign-in a moment after the first calls go out.
  // Wait for that first check, or the calls leave with no token and a parent viewing their child in
  // Kid mode gets sent to the access-code page. Once known, authStateReady resolves at once.
  const tokenFor = (forceRefresh: boolean): Promise<string | null> =>
    authReady().then(() => auth.currentUser?.getIdToken(forceRefresh).catch(() => null) ?? null);

  const withCredentials = (token: string | null): HttpRequest<unknown> => {
    const session = authService.getStudentSession();
    const headers: Record<string, string> = {};
    if (session && !req.headers.has(STUDENT_SESSION_HEADER)) headers[STUDENT_SESSION_HEADER] = session;
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const base = !token && req.headers.has('Authorization') ? req.clone({ headers: req.headers.delete('Authorization') }) : req;
    return Object.keys(headers).length ? base.clone({ setHeaders: headers }) : base;
  };

  const send = (forceRefresh: boolean) => defer(() => from(tokenFor(forceRefresh))).pipe(switchMap((token) => next(withCredentials(token))));

  // A parent's token can lapse while the app sits open (a sleeping laptop misses the background refresh):
  // after a 401, get a fresh token and send once more
  const withFreshToken = send(false).pipe(
    catchError((err: unknown) =>
      err instanceof HttpErrorResponse && err.status === 401 && auth.currentUser ? send(true) : throwError(() => err),
    ),
  );

  let waking = false;
  return withFreshToken.pipe(
    retry({
      count: WAKE_DELAYS_MS.length,
      delay: (err: unknown, attempt: number) => {
        if (!canRetryForWake(err, req.method)) return throwError(() => err);
        if (!waking) {
          waking = true;
          wake.start();
        }
        return timer(WAKE_DELAYS_MS[attempt - 1]);
      },
    }),
    finalize(() => {
      if (waking) wake.stop();
    }),
    catchError((err: unknown) => {
      // The free trial stopped this request: explain it on its own page
      const code = errorCode(err);
      if (code === 'TRIAL_ENDED' || code === 'REPORTS_CLOSED') {
        void router.navigate(['/trial-ended'], { queryParams: { reason: code, message: err instanceof HttpErrorResponse ? err.error?.error?.message : '' } });
      }
      // A child with no (or an old) session: log in again. A parent or teacher sees the error instead.
      // Never on the analyst pages: an analyst has no student session and must stay on the report.
      if (err instanceof HttpErrorResponse && err.status === 401 && code === SESSION_REQUIRED && !auth.currentUser
        && !/^\/analyst(\/|$|\?)/.test(router.url)) {
        authService.logoutStudent();
        void router.navigate(['/auth/access-code'], { queryParams: { [SESSION_EXPIRED_QUERY]: 1 } });
      }
      return throwError(() => err);
    }),
  );
};
