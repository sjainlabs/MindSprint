import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AdminReportService } from '../services/admin-report.service';

/**
 * The admin report: a Google sign-in whose email the backend lists as an admin. Signed-out visitors
 * go to the parent login; anyone else signed in goes to the home page. The backend checks again on
 * every request, so this only keeps others from seeing an empty page.
 */
export const adminAuthGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const admin = inject(AdminReportService);
  const router = inject(Router);

  let signedIn = authService.isParentLoggedIn();
  if (!signedIn) {
    try {
      signedIn = Boolean(await authService.handleRedirectLogin()) || authService.isParentLoggedIn();
    } catch {
      signedIn = false;
    }
  }
  if (!signedIn) return router.createUrlTree(['/auth/parent-login']);
  return (await admin.isAdmin()) ? true : router.createUrlTree(['/']);
};
