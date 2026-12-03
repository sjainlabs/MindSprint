import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { LearningPlanService } from '../services/learning-plan.service';
import { PlacementService, type PlacementView } from '../services/placement.service';
import { PlacementPageComponent } from './placement-page.component';

const question = { id: 'p1', strand: 'Number Sense', prompt: 'What is 2 + 3?', type: 'number', placeholder: 'Type your answer' };
const inProgress = (asked: number): PlacementView =>
  ({ status: 'in-progress', schoolGrade: 3, tiles: [], question: { ...question, id: `p${asked + 1}` }, asked, remaining: 10, lastCorrect: null, result: null, pace: null }) as unknown as PlacementView;
const done = {
  status: 'done', schoolGrade: 3, tiles: [], question: null, asked: 2, remaining: 0, lastCorrect: null, pace: 'accelerate',
  result: { schoolGrade: 3, workingGrade: 3, headlineGrade: 3, strands: [], goals: [], questions: 2, correct: 1 },
} as unknown as PlacementView;

describe('PlacementPageComponent', () => {
  const api = {
    get: vi.fn(),
    answer: vi.fn(),
    finish: vi.fn(),
    skip: vi.fn(),
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    Object.values(api).forEach((fn) => fn.mockReset());
    api.get.mockResolvedValue(inProgress(0));
    await TestBed.configureTestingModule({
      imports: [PlacementPageComponent],
      providers: [
        provideRouter([]),
        { provide: PlacementService, useValue: api },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'stu-1' } },
        { provide: LearningPlanService, useValue: { saveGrade: vi.fn() } },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.useRealTimers());

  const open = async () => {
    const fixture = TestBed.createComponent(PlacementPageComponent);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    return fixture;
  };

  it('lets a child pass a question with "I don\'t know" and gives a kind note', async () => {
    const fixture = await open();
    const page = fixture.componentInstance;
    expect(page.stage()).toBe('question');
    api.answer.mockResolvedValue({ ...inProgress(1), lastCorrect: false });

    const button = [...fixture.nativeElement.querySelectorAll('button')].find((b: HTMLButtonElement) => b.textContent?.includes("I don't know")) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    const pending = page.dontKnow();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(api.answer).toHaveBeenCalledWith('stu-1', 'p1', '', expect.any(Number));
    expect(fixture.nativeElement.textContent).toContain("That's OK!");
    await vi.advanceTimersByTimeAsync(1000);
    await pending;
    expect(page.question()?.id).toBe('p2');
    expect(page.passed()).toBe(true);
  });

  it('stops early and shows the skill band from the answers so far', async () => {
    const fixture = await open();
    api.finish.mockResolvedValue(done);
    await fixture.componentInstance.finishNow();
    expect(api.finish).toHaveBeenCalledWith('stu-1');
    expect(fixture.componentInstance.stage()).toBe('result');
  });

  it('goes to the plan when stopping before any answer', async () => {
    const fixture = await open();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    api.finish.mockResolvedValue({ ...inProgress(0), status: 'skipped', question: null });
    await fixture.componentInstance.finishNow();
    expect(navigate).toHaveBeenCalledWith(['/student/dashboard']);
  });
});
