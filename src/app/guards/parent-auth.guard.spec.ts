import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { parentAuthGuard } from './parent-auth.guard';
import { studentAuthGuard } from './student-auth.guard';

describe('parentAuthGuard and studentAuthGuard', () => {
  const authServiceMock = {
    isParentLoggedIn: () => false,
    isStudentLoggedIn: () => false,
    parentSignedIn: async () => false,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  const studentRoute = (query: Record<string, string>) => ({ queryParamMap: { has: (key: string) => key in query } }) as never;

  it('lets a signed-in parent straight through', async () => {
    vi.spyOn(authServiceMock, 'isParentLoggedIn').mockReturnValue(true);
    const restore = vi.spyOn(authServiceMock, 'parentSignedIn');
    expect(await TestBed.runInInjectionContext(() => parentAuthGuard({} as never, {} as never))).toBe(true);
    expect(restore).not.toHaveBeenCalled();
  });

  it('waits for Firebase to restore the sign-in after a page refresh', async () => {
    vi.spyOn(authServiceMock, 'parentSignedIn').mockResolvedValue(true);
    expect(await TestBed.runInInjectionContext(() => parentAuthGuard({} as never, {} as never))).toBe(true);
  });

  it('sends a signed-out visitor to the parent login', async () => {
    const router = TestBed.inject(Router);
    expect(await TestBed.runInInjectionContext(() => parentAuthGuard({} as never, {} as never))).toEqual(router.createUrlTree(['/auth/parent-login']));
  });

  it("lets a parent who refreshed a child's page stay on it once their sign-in is restored", async () => {
    vi.spyOn(authServiceMock, 'parentSignedIn').mockResolvedValue(true);
    expect(await TestBed.runInInjectionContext(() => studentAuthGuard(studentRoute({ studentId: 's1' }), {} as never))).toBe(true);
  });

  it('sends a visitor with no child session and no parent sign-in to the code page', async () => {
    const router = TestBed.inject(Router);
    expect(await TestBed.runInInjectionContext(() => studentAuthGuard(studentRoute({ studentId: 's1' }), {} as never)))
      .toEqual(router.createUrlTree(['/auth/access-code']));
  });
});
