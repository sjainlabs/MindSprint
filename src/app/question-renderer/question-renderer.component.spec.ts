import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QuestionRendererComponent } from './question-renderer.component';
import type { PracticeWorksheetQuestion } from '../services/learning-api.service';

const question = (prompt: string) => ({ id: 'q1', prompt, type: 'short_text', placeholder: 'Type your answer', layout: 'horizontal', metadata: {} }) as unknown as PracticeWorksheetQuestion;

/** A phone or tablet (touch, no mouse) or a computer */
const screen = (touch: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: touch && query.includes('coarse'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

describe('QuestionRendererComponent', () => {
  let fixture: ComponentFixture<QuestionRendererComponent>;
  let answers: string[];

  async function render(prompt: string, touch: boolean) {
    screen(touch);
    await TestBed.configureTestingModule({ imports: [QuestionRendererComponent] }).compileComponents();
    fixture = TestBed.createComponent(QuestionRendererComponent);
    fixture.componentRef.setInput('question', question(prompt));
    answers = [];
    fixture.componentInstance.answerChange.subscribe((value) => {
      answers.push(String(value));
      fixture.componentRef.setInput('answer', value);
    });
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const key = (page: HTMLElement, label: string) =>
    [...page.querySelectorAll<HTMLButtonElement>('.qr-numkey')].find((b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === label)!;

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem('mindsprint.answerInput');
  });

  it('should create', async () => {
    await render('What is 7 + 5?', false);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows the number pad on a touch screen instead of the system keyboard, and types with it', async () => {
    const page = await render('What is 1/2 + 1/4?', true);
    const box = page.querySelector<HTMLInputElement>('input.answer-input')!;
    expect(page.querySelector('.qr-numpad')).not.toBeNull();
    expect(box.getAttribute('inputmode')).toBe('none');

    for (const label of ['3', 'Fraction bar', '4']) key(page, label).click();
    expect(answers.at(-1)).toBe('3/4');
    key(page, 'Delete').click();
    expect(answers.at(-1)).toBe('3/');
  });

  it('switches to the keyboard when asked, and remembers it', async () => {
    const page = await render('What is 12 × 3?', true);
    (page.querySelector('.qr-pad-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.qr-numpad')).toBeNull();
    expect(page.querySelector('input.answer-input')!.getAttribute('inputmode')).not.toBe('none');
    expect(localStorage.getItem('mindsprint.answerInput')).toBe('keyboard');
  });

  it('keeps the keyboard for word answers, and for computers', async () => {
    let page = await render('Which is bigger, 3/4 or 2/3?', true);
    expect(page.querySelector('.qr-numpad')).toBeNull();
    TestBed.resetTestingModule();
    page = await render('What is 7 + 5?', false);
    expect(page.querySelector('.qr-numpad')).toBeNull();
    expect(page.querySelector('.qr-pad-toggle')).toBeNull();
  });
});
