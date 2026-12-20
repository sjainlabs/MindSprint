import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { HttpErrorResponse } from '@angular/common/http';
import { canRetryForWake, studentAccessInterceptor } from './student-access.interceptor';

import { auth } from '../firebase/firebase.config';

// The real Firebase auth, stubbed: no user until a test restores one in authStateReady
let restoredUser: null | { getIdToken: (force?: boolean) => Promise<string> } = null;

describe('studentAccessInterceptor', () => {
  afterEach(() => vi.restoreAllMocks());

  let router: Router;
  let logout: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    logout = vi.fn();
    restoredUser = null;
    vi.spyOn(auth, 'currentUser', 'get').mockImplementation(() => restoredUser as never);
    vi.spyOn(auth, 'authStateReady').mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([studentAccessInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getStudentSession: () => null, logoutStudent: logout } },
      ],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  async function refuse(atUrl: string): Promise<void> {
    vi.spyOn(router, 'url', 'get').mockReturnValue(atUrl);
    const request = firstValueFrom(TestBed.inject(HttpClient).get(`${environment.apiUrl}/learning-plan/s1/calendar-link`)).catch(() => null);
    // The request goes out once the (absent) sign-in token has been looked up
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/learning-plan/s1/calendar-link`)
      .flush({ error: { code: 'STUDENT_SESSION_REQUIRED', message: 'x' } }, { status: 401, statusText: 'Unauthorized' });
    await request;
  }

  it('sends a child with no session back to the access-code page', async () => {
    await refuse('/student/dashboard');
    expect(logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/access-code'], { queryParams: { expired: 1 } });
  });

  it('leaves a guest analyst on the report', async () => {
    await refuse('/analyst/plan');
    expect(logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it("waits for Firebase to restore a parent's sign-in, so their token goes with the first calls", async () => {
    // Page load: no user yet; Firebase restores the parent a moment later
    vi.spyOn(auth, 'authStateReady').mockImplementation(() => new Promise((resolve) => setTimeout(() => {
      restoredUser = { getIdToken: () => Promise.resolve('parent-token') };
      resolve();
    }, 5)));
    const request = firstValueFrom(TestBed.inject(HttpClient).get(`${environment.apiUrl}/rewards/s1`));
    await new Promise((resolve) => setTimeout(resolve, 20));
    const sent = TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/rewards/s1`);
    expect(sent.request.headers.get('Authorization')).toBe('Bearer parent-token');
    sent.flush({});
    await request;
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it("gets a fresh token and sends once more when a parent's token has lapsed", async () => {
    const getIdToken = vi.fn((force?: boolean) => Promise.resolve(force ? 'fresh-token' : 'stale-token'));
    restoredUser = { getIdToken };
    const http = TestBed.inject(HttpTestingController);
    const request = firstValueFrom(TestBed.inject(HttpClient).get(`${environment.apiUrl}/learning-plan/s1`));
    await new Promise((resolve) => setTimeout(resolve));
    const first = http.expectOne(`${environment.apiUrl}/learning-plan/s1`);
    expect(first.request.headers.get('Authorization')).toBe('Bearer stale-token');
    first.flush({ error: { code: 'STUDENT_SESSION_REQUIRED', message: 'x' } }, { status: 401, statusText: 'Unauthorized' });
    await new Promise((resolve) => setTimeout(resolve));
    const second = http.expectOne(`${environment.apiUrl}/learning-plan/s1`);
    expect(second.request.headers.get('Authorization')).toBe('Bearer fresh-token');
    second.flush({ ok: true });
    expect(await request).toEqual({ ok: true });
    expect(getIdToken).toHaveBeenCalledWith(true);
    // A signed-in parent is never sent to the child's code page
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('replaces a header a service set with no real token', async () => {
    const request = firstValueFrom(TestBed.inject(HttpClient).get(`${environment.apiUrl}/students/parent`, { headers: { Authorization: 'Bearer undefined' } }));
    await new Promise((resolve) => setTimeout(resolve));
    const sent = TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/students/parent`);
    expect(sent.request.headers.has('Authorization')).toBe(false);
    sent.flush({ students: [] });
    await request;
  });

  it('retries a sleeping server only when sending again is safe', () => {
    const error = (status: number, code?: string) => new HttpErrorResponse({ status, error: code ? { error: { code } } : null });
    expect(canRetryForWake(error(0), 'GET', true)).toBe(true);
    expect(canRetryForWake(error(502), 'GET', true)).toBe(true);
    expect(canRetryForWake(error(503), 'PUT', true)).toBe(true);
    // A POST may have reached the server: only when it said it stopped first
    expect(canRetryForWake(error(0), 'POST', true)).toBe(false);
    expect(canRetryForWake(error(503, 'TRY_AGAIN'), 'POST', true)).toBe(true);
    // Real answers and offline are not retried
    expect(canRetryForWake(error(404), 'GET', true)).toBe(false);
    expect(canRetryForWake(error(500), 'GET', true)).toBe(false);
    expect(canRetryForWake(error(0), 'GET', false)).toBe(false);
  });
});
