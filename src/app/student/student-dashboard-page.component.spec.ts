import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { LearningPlanService } from '../services/learning-plan.service';
import { DailyChallengeService } from '../services/daily-challenge.service';
import { ParentTestService } from '../services/parent-test.service';
import { PlacementService } from '../services/placement.service';
import { YoungLearnerService } from '../shared/young-learner/young-learner.service';
import { PlanActions } from './plan-actions';
import { StudentDashboardPageComponent } from './student-dashboard-page.component';

describe('StudentDashboardPageComponent: the child\'s page leads with their next step', () => {
  const setup = (data: Record<string, unknown> = {}) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}), data } } },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'kid-1', isParentLoggedIn: () => false, authReady: async () => undefined } },
        { provide: LearningPlanService, useValue: {} },
        { provide: DailyChallengeService, useValue: {} },
        { provide: ParentTestService, useValue: {} },
        { provide: PlacementService, useValue: {} },
        { provide: PlanActions, useValue: { open: vi.fn() } },
        { provide: YoungLearnerService, useValue: { label: () => '3', load: async () => undefined } },
      ],
    });
    return TestBed.runInInjectionContext(() => new StudentDashboardPageComponent());
  };

  beforeEach(() => {
    localStorage.removeItem('mindsprint.plan.open');
  });

  it('keeps the plan folded for the child even after a parent opened it on this device', () => {
    localStorage.setItem('mindsprint.plan.open', 'true');
    const page = setup();
    page.phase.set('ready');
    expect(page.expanded()).toBe(false);
    page.togglePlan();
    expect(page.expanded()).toBe(true);
    // The child's tap is never saved, so the next visit starts folded again
    expect(localStorage.getItem('mindsprint.plan.open')).toBe('true');
  });

  it('shows the plan open for a parent, and remembers when they fold it', () => {
    const page = setup();
    page.phase.set('ready');
    page.setParentMode(true);
    expect(page.expanded()).toBe(true);
    page.togglePlan();
    expect(page.expanded()).toBe(false);
    expect(localStorage.getItem('mindsprint.plan.open')).toBe('false');
  });

  it('opens and closes "Here\'s what you can do" from the New here? chip', () => {
    const page = setup();
    expect(page.helpOpen()).toBe(false);
    page.toggleHelp();
    expect(page.helpOpen()).toBe(true);
    page.toggleHelp();
    expect(page.helpOpen()).toBe(false);
  });

  it('names the next step by what it is', () => {
    const page = setup();
    expect(page.nextButtonLabel('practice')).toBe('▶ Start the worksheet');
    expect(page.nextButtonLabel('topic-test')).toBe('🏁 Take the topic test');
    expect(page.nextButtonLabel('study-guide-then-practice')).toBe('📘 Read the guide, then practise');
  });
  it('links to the plan from the child\'s home, and shows it open on its own page', () => {
    const home = setup();
    home.studentId.set('kid-1');
    expect(home.kidHome()).toBe(true);
    TestBed.resetTestingModule();
    const planPage = setup({ planPage: true });
    planPage.studentId.set('kid-1');
    planPage.phase.set('ready');
    expect(planPage.kidHome()).toBe(false);
    expect(planPage.expanded()).toBe(true);
  });
});
