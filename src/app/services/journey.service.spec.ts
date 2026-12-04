import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { JourneyService } from './journey.service';

describe('JourneyService', () => {
  function setup(session: string | null) {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getStudentSession: () => session } },
      ],
    });
    return { journey: TestBed.inject(JourneyService), http: TestBed.inject(HttpTestingController) };
  }

  afterEach(() => vi.useRealTimers());

  it('sends pages in a batch, without query strings', () => {
    const { journey, http } = setup('session-token');
    journey.track('page', '/practice/worksheet?code=7K3Q-M9XA');
    journey.track('worksheet.printed', '/practice/print');
    vi.advanceTimersByTime(10_000);
    const req = http.expectOne(`${environment.apiUrl}/journey`);
    expect(req.request.body.events.map((e: { name: string; path: string }) => [e.name, e.path])).toEqual([
      ['page', '/practice/worksheet'],
      ['worksheet.printed', '/practice/print'],
    ]);
    req.flush(null, { status: 204, statusText: 'No Content' });
    http.verify();
  });

  it('sends nothing for visitors who are not signed in', () => {
    const { journey, http } = setup(null);
    journey.track('page', '/');
    vi.advanceTimersByTime(10_000);
    http.expectNone(`${environment.apiUrl}/journey`);
  });
});
