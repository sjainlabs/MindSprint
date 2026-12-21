import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../services/auth.service';
import { LearningApiService } from '../services/learning-api.service';
import { LearningPlanService } from '../services/learning-plan.service';
import { PlacementService } from '../services/placement.service';
import { ParentDashboardPageComponent } from './parent-dashboard-page.component';
import { loginLink, loginMessage } from './share-login.component';

describe('ParentDashboardPageComponent: getting a child started', () => {
  async function setup() {
    const api = {
      getParentStudents: vi.fn().mockResolvedValue([
        { id: 'new', name: 'Mia Shah', grade: '3', masterySummary: '', upcomingTests: [], curricula: ['us'], skillCheck: 'not-started', accessCode: 'K7P2QX', signedInAt: null },
        { id: 'signed', name: 'Leo', grade: '2', masterySummary: '', upcomingTests: [], curricula: ['us'], skillCheck: 'not-started', accessCode: 'ABC234', signedInAt: '2026-12-20T09:00:00.000Z' },
        { id: 'placed', name: 'Raj', grade: '5', masterySummary: '', upcomingTests: [], curricula: ['india'], skillCheck: 'done', accessCode: 'RAJ567', skillBand: { grade: 6, schoolGrade: 5, checkedAt: '2026-11-20T10:00:00.000Z' } },
        { id: 'busy', name: 'Ana', grade: '4', masterySummary: '', upcomingTests: [], curricula: ['us'], skillCheck: 'skipped', accessCode: 'ANA789' },
      ]),
      getActivity: vi.fn().mockImplementation(async (id: string) => ({
        items: id === 'busy' || id === 'placed' ? [{ kind: 'worksheet', at: new Date().toISOString(), seconds: 600, questions: 10, correct: 8 }] : [],
      })),
      generateAccessCode: vi.fn().mockResolvedValue({ accessCode: 'NEW999' }),
    };
    const auth = { setActiveStudentId: vi.fn(), logout: vi.fn() };
    const placement = { deepCheck: vi.fn().mockResolvedValue({ areas: [], placedTotal: 18, check: null }) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LearningApiService, useValue: api },
        { provide: AuthService, useValue: auth },
        { provide: LearningPlanService, useValue: { proposals: vi.fn().mockResolvedValue([]) } },
        { provide: PlacementService, useValue: placement },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const component = TestBed.runInInjectionContext(() => new ParentDashboardPageComponent());
    await component.loadStudents();
    await vi.waitFor(() => expect(Object.keys(component.summaries()).length).toBe(4));
    await vi.waitFor(() => expect(component.placedTotals()['placed']).toBe(18));
    const byId = (id: string) => component.students().find((student) => student.id === id)!;
    return { api, auth, navigate, component, placement, byId };
  }

  it('marks only children with no practice and no finished skill check as not started', async () => {
    const { component, byId } = await setup();
    expect(component.notStarted(byId('new'))).toBe(true);
    expect(component.notStarted(byId('signed'))).toBe(true);
    expect(component.notStarted(byId('placed'))).toBe(false);
    // Skipped the check but practises: started
    expect(component.notStarted(byId('busy'))).toBe(false);
    expect(byId('signed').signedInAt).toBe('2026-12-20T09:00:00.000Z');
  });

  it('shows the current login code without replacing it', async () => {
    const { component, api, byId } = await setup();
    component.showAccessCode(byId('new'));
    expect(component.activeAccessCode()).toBe('K7P2QX');
    expect(component.codeFor()?.id).toBe('new');
    expect(api.generateAccessCode).not.toHaveBeenCalled();
  });

  it('loads how many topics are assumed known only for children with a skill band, and opens the deeper check as the child', async () => {
    const { component, placement, navigate, auth, byId } = await setup();
    expect(placement.deepCheck).toHaveBeenCalledTimes(1);
    expect(placement.deepCheck).toHaveBeenCalledWith('placed');
    await component.openDeepCheck(byId('placed'));
    expect(auth.setActiveStudentId).toHaveBeenLastCalledWith('placed');
    expect(navigate).toHaveBeenLastCalledWith(['/placement/deep-check']);
  });

  it('builds a sign-in link that fills in the code, and a message that still works without the link', () => {
    const link = loginLink('K7P2QX', 'https://example.com/MindSprint/#/parent/dashboard');
    expect(link).toBe('https://example.com/MindSprint/#/auth/access-code?code=K7P2QX');
    const message = loginMessage('Mia', 'K7P2QX', link);
    expect(message).toContain(link);
    expect(message).toContain("tap \"I'm a student\" and type your code: K7P2QX");
  });
});

describe('ParentDashboardPageComponent: the rating ask names the child on screen', () => {
  it('follows the selected child, and names no one when that child has not practised enough', async () => {
    const days = (n: number) => Array.from({ length: n }, (_, i) => ({ kind: 'worksheet', at: new Date(Date.now() - i * 86_400_000).toISOString(), seconds: 600, questions: 10, correct: 8 }));
    const api = {
      getParentStudents: vi.fn().mockResolvedValue([
        { id: 'mia', name: 'Mia', grade: '3', masterySummary: '', upcomingTests: [], curricula: ['us'], skillCheck: 'done' },
        { id: 'zoe', name: 'Zoe', grade: '1', masterySummary: '', upcomingTests: [], curricula: ['us'], skillCheck: 'done' },
      ]),
      getActivity: vi.fn().mockImplementation(async (id: string) => ({ items: id === 'mia' ? days(5) : days(1) })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LearningApiService, useValue: api },
        { provide: AuthService, useValue: { setActiveStudentId: vi.fn(), logout: vi.fn() } },
        { provide: LearningPlanService, useValue: { proposals: vi.fn().mockResolvedValue([]) } },
        { provide: PlacementService, useValue: { deepCheck: vi.fn().mockResolvedValue({ areas: [], placedTotal: 0, check: null }) } },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new ParentDashboardPageComponent());
    await component.loadStudents();
    await vi.waitFor(() => expect(Object.keys(component.summaries()).length).toBe(2));
    component.hasRated.set(false);

    component.select('mia');
    expect(component.ratingChild()).toBe('Mia');
    component.select('zoe');
    expect(component.ratingChild()).toBeNull();
    // Still asked: Mia has practised enough
    expect(component.askToRate()).toBe(true);
  });
});
