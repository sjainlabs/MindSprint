import { ApplicationConfig, inject, isDevMode, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { rewardsRefreshInterceptor } from './services/rewards-refresh.interceptor';
import { analystInterceptor } from './analyst/analyst.interceptor';
import { studentAccessInterceptor } from './services/student-access.interceptor';
import { JourneyService } from './services/journey.service';
import { keepFocusedInputVisible } from './shared/keyboard-visibility';
import { InstallService } from './services/install.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    provideHttpClient(withInterceptors([studentAccessInterceptor, analystInterceptor, rewardsRefreshInterceptor])),
    // Pages opened, for the server's journey log
    provideAppInitializer(() => void inject(JourneyService)),
    // iPad and iPhone keyboards cover the page: keep the answer box being typed in above them
    provideAppInitializer(() => void keepFocusedInputVisible()),
    // Listening from the start: Chrome says once, early, that the app can be installed
    provideAppInitializer(() => void inject(InstallService)),
    // Installable app and phone reminders; registered once the app has settled, so it never slows the first load
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' }),
  ]
};
