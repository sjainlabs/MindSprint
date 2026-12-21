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
  const setup = () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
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
    localStorage.removeItem('mindsprint.kidTourSeen');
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

  it('shows the "New here?" guide until the child says Got it', () => {
    expect(setup().tourOpen()).toBe(true);
    const page = TestBed.runInInjectionContext(() => new StudentDashboardPageComponent());
    page.closeTour();
    expect(page.tourOpen()).toBe(false);
    TestBed.resetTestingModule();
    expect(setup().tourOpen()).toBe(false);
  });

  it('names the next step by what it is', () => {
    const page = setup();
    expect(page.nextButtonLabel('practice')).toBe('▶ Start the worksheet');
    expect(page.nextButtonLabel('topic-test')).toBe('🏁 Take the topic test');
    expect(page.nextButtonLabel('study-guide-then-practice')).toBe('📘 Read the guide, then practise');
  });
});
