import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Teachers sign in with Google like parents; signed-out visitors go to the teacher login. */
export const teacherAuthGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // On a page refresh Firebase restores the saved sign-in a moment after the app starts: wait for it,
  // or a signed-in parent is sent to the login page
  if (authService.isParentLoggedIn() || (await authService.parentSignedIn().catch(() => false))) return true;

  return router.createUrlTree(['/auth/parent-login'], { queryParams: { role: 'teacher' } });
};
