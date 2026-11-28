import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { studentAccessInterceptor } from './student-access.interceptor';

vi.mock('../firebase/firebase.config', () => ({ auth: { currentUser: null } }));

describe('studentAccessInterceptor', () => {
  let router: Router;
  let logout: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    logout = vi.fn();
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
});
