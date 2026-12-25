import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ExamTakePageComponent } from './exam-take-page.component';
import { ExamsService, clock } from '../services/exams.service';
import { AuthService } from '../services/auth.service';

const started = {
  exam: { id: 'jee-main-maths', name: 'JEE Main maths mock', flag: '🇮🇳', forWho: '', minutes: 60, questions: 2, formatNote: '', scoringNote: '', sections: [] },
  test: { testId: 'adhoc-1', generatedAt: '', questions: [
    { id: 'q1', prompt: 'What is 2 + 2?', type: 'short_text' as const, layout: 'horizontal' as const, topicId: 't', section: 'Algebra' },
    { id: 'q2', prompt: 'What is 3 + 3?', type: 'short_text' as const, layout: 'horizontal' as const, topicId: 't', section: 'Algebra' },
  ] },
};

describe('ExamTakePageComponent', () => {
  afterEach(() => localStorage.removeItem('mindsprint.exam.inProgress'));

  it('runs a paper: answers, flags, keeps progress on the device, and submits', async () => {
    const submit = vi.fn().mockResolvedValue({ result: { testId: 'adhoc-1', score: 1, total: 2, results: [] }, exam: { right: 1, wrong: 0, blank: 1, total: 2, score: { value: 4, outOf: 8, label: 'JEE', estimate: false }, sections: [], weakTopics: [], scoringNote: '' } });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'jee-main-maths' }) } } },
        { provide: ExamsService, useValue: { start: vi.fn().mockResolvedValue(started), submit } },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'kid-1' } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new ExamTakePageComponent());
    page.ngOnInit();
    await page.start();
    expect(page.phase()).toBe('running');
    expect(page.remaining()).toBe(3600);
    page.setAnswer('q1', '4');
    page.toggleFlag('q2');
    expect(JSON.parse(localStorage.getItem('mindsprint.exam.inProgress')!).answers).toEqual({ q1: '4' });
    page.go(1);
    expect(page.current()?.id).toBe('q2');
    await page.submit();
    expect(submit).toHaveBeenCalledWith('kid-1', 'jee-main-maths', 'adhoc-1', { q1: '4' }, expect.any(String));
    expect(page.phase()).toBe('done');
    expect(localStorage.getItem('mindsprint.exam.inProgress')).toBeNull();
    page.ngOnDestroy();
  });

  it('shows minutes and seconds', () => {
    expect(clock(3725)).toBe('62:05');
    expect(clock(-3)).toBe('0:00');
  });
});
