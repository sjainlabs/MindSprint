import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { studentAccessInterceptor } from './student-access.interceptor';

import { auth } from '../firebase/firebase.config';

// The real Firebase auth, stubbed: no user until a test restores one in authStateReady
let restoredUser: null | { getIdToken: () => Promise<string> } = null;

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
});
