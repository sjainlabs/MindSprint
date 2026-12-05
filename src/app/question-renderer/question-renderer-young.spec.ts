import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { QuestionRendererComponent } from './question-renderer.component';
import { YoungLearnerService } from '../shared/young-learner/young-learner.service';
import { ReadAloudService } from '../components/read-aloud/read-aloud.component';

describe('QuestionRendererComponent for young children', () => {
  let spoken: string[];

  // The question's picture loads with @defer, which needs the components compiled first
  async function render(grade: number | null, prompt: string, autoRead = true) {
    spoken = [];
    const g = signal(grade);
    const young = {
      grade: g,
      young: () => g() !== null && g()! <= 2,
      preReader: () => g() === 0,
      autoRead: signal(autoRead),
      load: async () => undefined,
      setAutoRead: () => undefined,
    };
    const speech = {
      supported: true,
      speakingId: signal<string | null>(null),
      speak: (_id: string, text: string) => spoken.push(text),
      speakQuestion: (_id: string, english: string) => spoken.push(english),
      stop: () => undefined,
    };
    TestBed.configureTestingModule({
      imports: [QuestionRendererComponent],
      providers: [{ provide: YoungLearnerService, useValue: young }, { provide: ReadAloudService, useValue: speech }],
    });
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(QuestionRendererComponent);
    fixture.componentRef.setInput('question', { id: 'q1', prompt, type: 'short_text' });
    const answers: unknown[] = [];
    fixture.componentInstance.answerChange.subscribe((a) => answers.push(a));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, answers };
  }

  const buttons = (el: HTMLElement, selector: string) => [...el.querySelectorAll<HTMLButtonElement>(selector)];

  it('gives a Kindergartner big buttons for a word answer, and taps fill the answer', async () => {
    const { el, answers } = await render(0, 'Is 6 less than, equal to, or greater than 9? Answer: less, equal, or greater.');
    const choices = buttons(el, '.qr-choice');
    expect(choices.map((b) => b.textContent?.replace(/\s+/g, ''))).toEqual(['<less', '=equal', '>greater']);
    expect(el.querySelector('input.answer-input')).toBeNull();
    choices[0].click();
    expect(answers).toEqual(['less']);
  });

  it('gives a Kindergartner the number pad for a number answer, not the keyboard', async () => {
    const { el, answers } = await render(0, 'Write "twenty-four" as a number.');
    const pad = buttons(el, '.qr-pad-key');
    expect(pad.length).toBe(12);
    pad.find((b) => b.textContent === '2')!.click();
    expect(answers).toEqual(['2']);
  });

  it('keeps the usual typed answer for older children', async () => {
    const { el } = await render(4, 'Is 6 less than, equal to, or greater than 9? Answer: less, equal, or greater.');
    expect(el.querySelector('.qr-choice')).toBeNull();
    expect(el.querySelector('input.answer-input')).not.toBeNull();
    expect(el.querySelector('.qv-hear')).toBeNull();
  });

  it('reads the question aloud by itself for Kindergarten to Grade 2, and again on "Hear it"', async () => {
    vi.useFakeTimers();
    try {
      const { el, fixture } = await render(1, 'How many dots? ●●●');
      expect(el.querySelector('.qv-hear')?.textContent).toContain('Hear it');
      vi.advanceTimersByTime(400);
      expect(spoken).toEqual(['How many dots?']);
      (el.querySelector('.qv-hear') as HTMLButtonElement).click();
      expect(spoken).toHaveLength(2);

      fixture.componentRef.setInput('question', { id: 'q2', prompt: 'What is 2 + 3?', type: 'short_text' });
      fixture.detectChanges();
      vi.advanceTimersByTime(400);
      expect(spoken.at(-1)).toBe('What is 2 + 3?');
    } finally {
      vi.useRealTimers();
    }
  });

  it('waits for "Hear it" when auto-read is turned off', async () => {
    vi.useFakeTimers();
    try {
      await render(0, 'How many dots? ●●●', false);
      vi.advanceTimersByTime(400);
      expect(spoken).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});
