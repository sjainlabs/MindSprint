import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { rewardsRefreshInterceptor } from './services/rewards-refresh.interceptor';
import { analystInterceptor } from './analyst/analyst.interceptor';
import { studentAccessInterceptor } from './services/student-access.interceptor';
import { JourneyService } from './services/journey.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    provideHttpClient(withInterceptors([studentAccessInterceptor, analystInterceptor, rewardsRefreshInterceptor])),
    // Pages opened, for the server's journey log
    provideAppInitializer(() => void inject(JourneyService)),
  ]
};
