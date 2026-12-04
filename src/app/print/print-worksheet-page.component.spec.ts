import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { JourneyService } from '../services/journey.service';
import { LearningApiService } from '../services/learning-api.service';
import { PracticeTopicCatalogService } from '../services/practice-topic-catalog.service';
import { YoungLearnerService } from '../shared/young-learner/young-learner.service';
import { PrintWorksheetPageComponent } from './print-worksheet-page.component';

describe('PrintWorksheetPageComponent', () => {
  async function render(topic: { id: string; name: string; cbseGrade: number; practiceLevel: string }, questions: Array<[string, string]>, query: Record<string, string> = {}) {
    const createPracticeWorksheetV1 = vi.fn().mockImplementation((payload: { questionCount: number }) =>
      of({ printCode: '7K3Q-M9XA', questions: questions.slice(0, payload.questionCount).map(([prompt, correctAnswer], i) => ({ id: `q${i}`, prompt, correctAnswer, type: 'short_text' })) }),
    );
    const markWorksheetPrinted = vi.fn().mockReturnValue(of({}));
    TestBed.configureTestingModule({
      imports: [PrintWorksheetPageComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ topic: topic.id, ...query }) } } },
        { provide: LearningApiService, useValue: { createPracticeWorksheetV1, markWorksheetPrinted } },
        { provide: JourneyService, useValue: { track: vi.fn() } },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'kai' } },
        { provide: PracticeTopicCatalogService, useValue: { loadMergedCatalogAsync: async () => undefined, getCatalog: () => [topic] } },
        { provide: YoungLearnerService, useValue: { load: async () => undefined, preReader: signal(false) } },
      ],
    });
    const fixture = TestBed.createComponent(PrintWorksheetPageComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, createPracticeWorksheetV1, markWorksheetPrinted };
  }

  const K_TOPIC = { id: 'k-more-or-fewer', name: 'More or Fewer (Pictures)', cbseGrade: 0, practiceLevel: 'PreBeginner' };
  const K_QUESTIONS: Array<[string, string]> = [
    ['Are there more apples or bananas? 🍎🍎🍎  🍌🍌 Answer: apples or bananas.', 'apples'],
    ['How many ducks? 🦆🦆🦆', '3'],
  ];

  it('makes a big Kindergarten sheet: answers to circle, boxes to write in, stars to colour, and an answer key', async () => {
    const { el, createPracticeWorksheetV1 } = await render(K_TOPIC, K_QUESTIONS);
    expect(createPracticeWorksheetV1).toHaveBeenCalledWith(expect.objectContaining({ topic: ['k-more-or-fewer'], source: 'print', questionCount: 6, grade: '0' }));
    expect(el.querySelector('.print-page')?.classList).toContain('kid');
    expect(el.querySelector('.sheet-grade')?.textContent).toBe('Kindergarten');
    expect([...el.querySelectorAll('.bubble')].map((b) => b.textContent?.trim())).toEqual(['🍎apples', '🍌bananas']);
    expect(el.querySelectorAll('.answer-box')).toHaveLength(1);
    expect(el.querySelectorAll('.star')).toHaveLength(2);
    expect(el.querySelector('.answer-key')?.textContent).toContain('apples');
  });

  it('leaves the answer key out when unticked, and makes new questions on request', async () => {
    const { fixture, el, createPracticeWorksheetV1 } = await render(K_TOPIC, K_QUESTIONS);
    fixture.componentInstance.answerKey.set(false);
    fixture.detectChanges();
    expect(el.querySelector('.answer-key')).toBeNull();
    fixture.componentInstance.setCount('4');
    expect(createPracticeWorksheetV1).toHaveBeenLastCalledWith(expect.objectContaining({ questionCount: 4 }));
  });

  it('gives older children two columns with answer lines, and the count asked for', async () => {
    const { el, createPracticeWorksheetV1 } = await render(
      { id: 'fractions-equivalent', name: 'Equivalent Fractions', cbseGrade: 3, practiceLevel: 'Elementary' },
      [['Write an equivalent fraction for 1/2', '2/4']],
      { count: '12' },
    );
    expect(createPracticeWorksheetV1).toHaveBeenCalledWith(expect.objectContaining({ questionCount: 12, grade: '3' }));
    expect(el.querySelector('.print-page')?.classList).not.toContain('kid');
    expect(el.querySelector('.answer-line')).not.toBeNull();
    expect(el.querySelector('.star')).toBeNull();
    expect(el.querySelector('.sheet-grade')?.textContent).toBe('Grade 3');
  });

  it('prints the sheet code, and only uses the sheet up once it is printed', async () => {
    const { fixture, el, markWorksheetPrinted } = await render(K_TOPIC, K_QUESTIONS);
    expect(el.querySelector('.sheet-code')?.textContent).toBe('7K3Q-M9XA');
    expect(el.querySelector('.enter-later')?.textContent).toContain('#/practice/printed');
    // Previewing and changing the count use nothing up
    fixture.componentInstance.setCount('4');
    expect(markWorksheetPrinted).not.toHaveBeenCalled();

    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    fixture.componentInstance.print();
    // Ctrl+P after the button doesn't mark it twice
    window.dispatchEvent(new Event('beforeprint'));
    expect(print).toHaveBeenCalled();
    expect(markWorksheetPrinted).toHaveBeenCalledTimes(1);
    // "We'll type the answers in later" is ticked unless they untick it
    expect(markWorksheetPrinted).toHaveBeenCalledWith('7K3Q-M9XA', true);
    // Unticked after printing, the printed sheet comes off the waiting list
    fixture.componentInstance.setAnswersLater(false);
    expect(markWorksheetPrinted).toHaveBeenLastCalledWith('7K3Q-M9XA', false);
    print.mockRestore();
  });

  it('asks for a topic when none was picked', async () => {
    TestBed.configureTestingModule({
      imports: [PrintWorksheetPageComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
        { provide: LearningApiService, useValue: {} },
        { provide: JourneyService, useValue: { track: vi.fn() } },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'kai' } },
        { provide: PracticeTopicCatalogService, useValue: {} },
        { provide: YoungLearnerService, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(PrintWorksheetPageComponent);
    await fixture.componentInstance.ngOnInit();
    expect(fixture.componentInstance.error()).toContain('Pick a topic');
  });
});
