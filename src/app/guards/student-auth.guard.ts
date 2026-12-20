import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * A child signed in with their code, or a parent or teacher viewing a child (?studentId=…). On a page
 * refresh the adult's Firebase sign-in arrives a moment after the app starts, so wait for it before
 * sending them to the child's code page.
 */
export const studentAuthGuard: CanActivateFn = async (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isStudentLoggedIn()) {
    return true;
  }

  if (route.queryParamMap.has('studentId')
    && (authService.isParentLoggedIn() || (await authService.parentSignedIn().catch(() => false)))) {
    return true;
  }

  return router.createUrlTree(['/auth/access-code']);
};
