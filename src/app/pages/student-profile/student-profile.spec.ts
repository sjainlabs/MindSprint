import { of, throwError } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { StudentProfileComponent } from './student-profile';
import { StudentIntelligenceService } from '../../services/student-intelligence.service';
import { OnboardingService } from '../../services/onboarding.service';
import { AuthService } from '../../services/auth.service';

const mockProfile = {
  studentId: 'kid-1',
  age: 9,
  grade: 4,
  masteryLevels: { addition: 90, subtraction: 85, multiplication: 75, division: 70 },
  topicMastery: {},
  xp: 1200,
  level: 8,
  streak: 5,
  badges: [],
  goals: ['Master fractions'],
  learningPathLevel: 7,
  updatedAt: new Date().toISOString(),
};

const mockOnboarding = {
  studentId: 'kid-1',
  age: 9,
  grade: 4,
  goals: ['school'],
  confidenceLevel: 'medium',
  placementScore: 72,
  personalizedPath: ['Review place value', 'Start long multiplication'],
  avatar: '🦊',
  mathWorld: 'Number Forest',
  completedAt: new Date().toISOString(),
};

describe('StudentProfileComponent', () => {
  let queryStudentId: string | null;
  let storedStudentId: string | null;

  const intelligence = { getStudentProfile: vi.fn(() => of(mockProfile)) };
  const onboarding = { getOnboarding: vi.fn(() => of(mockOnboarding)) };
  const auth = {
    getStoredStudentId: vi.fn(() => storedStudentId),
    setActiveStudentId: vi.fn(),
    getStudentProfile: vi.fn(async () => ({ name: 'Asha' })),
  };

  const create = () => {
    const fixture = TestBed.createComponent(StudentProfileComponent);
    fixture.detectChanges();
    return fixture;
  };
  const settle = async (fixture: ReturnType<typeof create>) => {
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    queryStudentId = null;
    storedStudentId = 'kid-1';
    await TestBed.configureTestingModule({
      imports: [StudentProfileComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { get queryParamMap() { return convertToParamMap(queryStudentId ? { studentId: queryStudentId } : {}); } } },
        },
        { provide: StudentIntelligenceService, useValue: intelligence },
        { provide: OnboardingService, useValue: onboarding },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
  });

  it('loads the stored child’s profile and onboarding on init', async () => {
    const fixture = create();
    const page = await settle(fixture);

    expect(intelligence.getStudentProfile).toHaveBeenCalledWith('kid-1');
    expect(onboarding.getOnboarding).toHaveBeenCalledWith('kid-1');
    expect(auth.setActiveStudentId).toHaveBeenCalledWith('kid-1');
    expect(fixture.componentInstance.studentName()).toBe('Asha');
    expect(auth.getStudentProfile).toHaveBeenCalledTimes(1);
    expect(page.textContent).toContain('Grade 4');
    expect(page.textContent).toContain('Number Forest');
    expect(page.textContent).toContain('Review place value');
  });

  it('prefers the child named in the address over the stored one', () => {
    queryStudentId = 'kid-2';
    create();

    expect(intelligence.getStudentProfile).toHaveBeenCalledWith('kid-2');
    expect(auth.setActiveStudentId).toHaveBeenCalledWith('kid-2');
  });

  it('asks the parent to pick a child when none is chosen, without calling the API', async () => {
    storedStudentId = null;
    const fixture = create();
    const page = await settle(fixture);

    expect(intelligence.getStudentProfile).not.toHaveBeenCalled();
    expect(onboarding.getOnboarding).not.toHaveBeenCalled();
    expect(fixture.componentInstance.errorMessage()).toBe('Student not found. Select a child from the parent dashboard first.');
    expect(page.textContent).toContain('Select a child from the parent dashboard first');
  });

  it('shows an error when the profile fails to load, and still shows onboarding', async () => {
    intelligence.getStudentProfile.mockReturnValueOnce(throwError(() => new Error('Network error')));
    const fixture = create();
    const page = await settle(fixture);

    expect(fixture.componentInstance.errorMessage()).toBe('Unable to load student profile.');
    expect(fixture.componentInstance.profile()).toBeNull();
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(page.textContent).toContain('Number Forest');
  });

  it('says onboarding is not ready when it fails to load', async () => {
    onboarding.getOnboarding.mockReturnValueOnce(throwError(() => new Error('404')));
    const fixture = create();
    const page = await settle(fixture);

    expect(fixture.componentInstance.onboarding()).toBeNull();
    expect(page.textContent).toContain('Onboarding details are not available yet.');
  });

  it('falls back to "Student" when the name cannot be read', async () => {
    auth.getStudentProfile.mockRejectedValueOnce(new Error('offline'));
    const fixture = create();
    await settle(fixture);

    expect(fixture.componentInstance.studentName()).toBe('Student');
  });

  it('reloads for the current child when Load Profile is pressed', async () => {
    const fixture = create();
    await settle(fixture);
    fixture.componentInstance.studentId.set('kid-3');

    fixture.componentInstance.loadProfile();

    expect(intelligence.getStudentProfile).toHaveBeenLastCalledWith('kid-3');
    expect(onboarding.getOnboarding).toHaveBeenLastCalledWith('kid-3');
  });
});
