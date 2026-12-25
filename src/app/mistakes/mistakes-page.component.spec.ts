import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MistakesPageComponent } from './mistakes-page.component';
import { MistakesService, type Notebook } from '../services/mistakes.service';
import { AuthService } from '../services/auth.service';

const notebook: Notebook = {
  open: [
    { id: 'w2:a', prompt: 'What is 45 × 12?', yourAnswer: '530', expectedAnswer: '540', steps: ['45 × 10 = 450', '45 × 2 = 90'], topicId: 't', topicName: 'Multiply', kind: 'practice', at: '2026-12-05T10:00:00Z' },
    { id: 'w1:a', prompt: 'What is 23 × 14?', yourAnswer: '312', expectedAnswer: '322', steps: [], topicId: 't', topicName: 'Multiply', kind: 'practice', at: '2026-12-01T10:00:00Z' },
  ],
  fixed: 3,
  topics: [{ topicId: 't', topicName: 'Multiply', count: 2 }],
  session: ['w1:a', 'w2:a'],
};

describe('MistakesPageComponent', () => {
  it('redoes the oldest mistakes first and counts the ones fixed', async () => {
    const redo = vi.fn().mockResolvedValueOnce({ correct: true, expectedAnswer: '322', steps: [] }).mockResolvedValueOnce({ correct: false, expectedAnswer: '540', steps: ['x'] });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: MistakesService, useValue: { notebook: vi.fn().mockResolvedValue(notebook), redo } },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'kid-1' } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new MistakesPageComponent());
    await page.ngOnInit();
    page.startRedo();
    expect(page.current()?.id).toBe('w1:a');
    page.given.set('322');
    await page.check(page.current()!);
    expect(redo).toHaveBeenCalledWith('kid-1', 'w1:a', '322');
    page.next();
    page.given.set('530');
    await page.check(page.current()!);
    page.next();
    expect(page.phase()).toBe('done');
    expect(page.fixedNow()).toBe(1);
  });
});
