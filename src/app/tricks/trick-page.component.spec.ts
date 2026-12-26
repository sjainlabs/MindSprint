import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TrickPageComponent } from './trick-page.component';
import { TricksService, sameAnswer, type TrickDetail } from '../services/tricks.service';

const trick: TrickDetail = {
  id: 'times-11', name: '× 11', origin: 'vedic', originLabel: 'Vedic maths', flag: '🇮🇳', fromGrade: 5, exams: ['SAT'], summary: 's',
  rule: 'r', why: 'w', whenNot: 'n', example: { question: '52 × 11', steps: ['a'], answer: '572' }, guides: [],
  drill: [
    { prompt: '52 × 11', answer: '572', steps: ['5 7 2'] },
    { prompt: 'Which?', answer: '1081', choices: ['1071', '1081', '1091'], steps: ['x'] },
  ],
};

describe('Smart Tricks', () => {
  it('matches answers ignoring spaces, case and thousands commas', () => {
    expect(sameAnswer(' 1,200 ', '1200')).toBe(true);
    expect(sameAnswer('Yes', 'yes')).toBe(true);
    expect(sameAnswer('−5', '-5')).toBe(true);
    expect(sameAnswer('–5', '-5')).toBe(true);
    expect(sameAnswer('5', '-5')).toBe(false);
    expect(sameAnswer('', '0')).toBe(false);
    expect(sameAnswer('1201', '1200')).toBe(false);
  });

  it('runs a drill: check, show the steps, count right answers, then the summary', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'times-11' })) } },
        { provide: TricksService, useValue: { get: vi.fn().mockResolvedValue(trick) } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new TrickPageComponent());
    await page.ngOnInit();
    await vi.waitFor(() => expect(page.trick()).not.toBeNull());
    page.start();
    page.given.set('572');
    page.check();
    expect(page.lastRight()).toBe(true);
    page.next();
    page.given.set('1071');
    page.check();
    expect(page.lastRight()).toBe(false);
    page.next();
    expect(page.phase()).toBe('done');
    expect(page.right()).toBe(1);
    page.ngOnDestroy();
  });
});
