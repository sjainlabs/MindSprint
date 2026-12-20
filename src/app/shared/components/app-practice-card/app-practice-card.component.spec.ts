import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { TopicTestStatus } from '../../../services/topic-test.service';
import { AppPracticeCardComponent } from './app-practice-card.component';

const status = (overrides: Partial<TopicTestStatus> = {}): TopicTestStatus => ({
  topicId: 'weight-capacity', topicName: 'Weight and Capacity', state: 'practising',
  qualifyingSheets: 7, sheetsRequired: 10, sheetsRemaining: 3, sheetsCompleted: 9, averageAccuracy: 82,
  attempts: 0, lastTestAccuracy: null, lastTestAt: null, lockedBy: null, ...overrides,
});

describe('AppPracticeCardComponent: sheets, accuracy and test tiles', () => {
  const render = (testStatus: TopicTestStatus | null) => {
    TestBed.configureTestingModule({ imports: [AppPracticeCardComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AppPracticeCardComponent);
    fixture.componentInstance.topic = { id: 'weight-capacity', name: 'Weight and Capacity', cbseGrade: 3 };
    fixture.componentInstance.testStatus = testStatus;
    fixture.detectChanges();
    return fixture;
  };
  /** Each tile's value and label, e.g. "9 sheets done" */
  const text = (el: HTMLElement) =>
    [...el.querySelectorAll('.stat')].map((tile) => [...tile.querySelectorAll('.stat-value, .stat-label')].map((part) => part.textContent!.trim()).join(' ')).join(' | ');

  it('shows sheets done, accuracy and sheets to go, with the details in a tooltip', () => {
    const fixture = render(status());
    const card = fixture.nativeElement as HTMLElement;
    expect(card.querySelector('.progress-bar')).toBeNull();
    expect(text(card)).toContain('9 sheets done');
    expect(text(card)).toContain('82% accuracy');
    expect(text(card)).toContain('3 to go for the test ⓘ');
    const tip = card.querySelector('.stat.test')!.getAttribute('data-tip')!;
    expect(tip).toContain('3 more practice sheets at 80% or better unlock the Topic Test (7 of 10 done)');
  });

  it('shows one short line for a topic not started yet, and says the count restarted after a failed test', () => {
    const fresh = render(status({ sheetsCompleted: 0, averageAccuracy: null, qualifyingSheets: 0, sheetsRemaining: 10 }));
    expect(fresh.nativeElement.querySelector('.stats')).toBeNull();
    expect(fresh.nativeElement.querySelector('.stats-new').textContent).toContain('New topic · 10 good sheets unlock the test');
    TestBed.resetTestingModule();
    const started = render(status({ sheetsCompleted: 2, averageAccuracy: null }));
    expect(text(started.nativeElement)).toContain('– accuracy');
    TestBed.resetTestingModule();
    const retry = render(status({ attempts: 1, lastTestAccuracy: 65 }));
    expect(retry.nativeElement.querySelector('.stat.test').getAttribute('data-tip')).toContain('Last test: 65%');
  });

  it('says what the topic is about when the name is hovered, focused or tapped', () => {
    TestBed.configureTestingModule({ imports: [AppPracticeCardComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AppPracticeCardComponent);
    const toggle = vi.fn();
    fixture.componentInstance.toggle.subscribe(toggle);
    fixture.componentInstance.topic = { id: 'weight-capacity', name: 'Weight and Capacity', cbseGrade: 3, band: 'C', description: 'Weight tells how heavy something is.' };
    fixture.detectChanges();
    const name = fixture.nativeElement.querySelector('h4') as HTMLElement;
    expect(name.getAttribute('data-tip')).toBe('Weight tells how heavy something is.');
    expect(name.getAttribute('tabindex')).toBe('0');
    expect(name.getAttribute('aria-label')).toBe('Weight and Capacity. Weight tells how heavy something is.');
    name.click();
    expect(toggle).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.band').getAttribute('data-tip')).toContain('Difficulty step C');

    // No description: a plain name that still selects the card
    fixture.componentInstance.topic = { id: 'x', name: 'Plain', cbseGrade: 3 };
    fixture.detectChanges();
    expect(name.hasAttribute('data-tip')).toBe(false);
    name.click();
    expect(toggle).toHaveBeenCalled();
  });

  it('shows an example question under the title', () => {
    TestBed.configureTestingModule({ imports: [AppPracticeCardComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AppPracticeCardComponent);
    fixture.componentInstance.topic = {
      id: 'addition-3-digit', name: '3-Digit Addition', cbseGrade: 2,
      example: { prompt: 'What is 366 + 339?', answer: '705' },
    };
    fixture.detectChanges();
    const example = fixture.nativeElement.querySelector('.card-example') as HTMLElement;
    expect(example.textContent).toContain('e.g.');
    expect(example.textContent).toContain('What is 366 + 339?');
    // The answer is not given away
    expect(example.textContent).not.toContain('705');
  });

  it('has icon buttons with tooltips for the study guide and printing', () => {
    TestBed.configureTestingModule({ imports: [AppPracticeCardComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AppPracticeCardComponent);
    fixture.componentInstance.topic = { id: 'weight-capacity', name: 'Weight and Capacity', cbseGrade: 3 };
    fixture.componentInstance.guideLink = '/study-guides/topic/weight-capacity';
    fixture.detectChanges();
    const icons = [...fixture.nativeElement.querySelectorAll('.icon-btn')] as HTMLElement[];
    expect(icons.map((icon) => icon.getAttribute('data-tip'))).toEqual(['Study guide', 'Print a worksheet']);
    expect(icons[1].getAttribute('aria-label')).toBe('Print a worksheet for Weight and Capacity');
  });

  it('offers the test when it is unlocked, without selecting the card', () => {
    const fixture = render(status({ state: 'eligible', sheetsRemaining: 0, qualifyingSheets: 10 }));
    const taken = vi.fn();
    const toggled = vi.fn();
    fixture.componentInstance.takeTest.subscribe(taken);
    fixture.componentInstance.toggle.subscribe(toggled);
    (fixture.nativeElement.querySelector('.test-btn') as HTMLButtonElement).click();
    expect(taken).toHaveBeenCalledTimes(1);
    expect(toggled).not.toHaveBeenCalled();
  });

  it('shows a passed test and a locked one', () => {
    expect(text(render(status({ state: 'passed', lastTestAccuracy: 92, sheetsRemaining: 0 })).nativeElement)).toContain('🏆 92% test passed ⓘ');
    TestBed.resetTestingModule();
    const locked = render(status({ state: 'locked', lockedBy: { topicId: 'fractions', topicName: 'Fractions', reason: 'failed', accuracy: 60 } }));
    expect(locked.nativeElement.querySelector('.stat.test').getAttribute('data-tip')).toContain('Pass the Fractions test first');
  });

  it('labels Start for where the child is, with the question count', () => {
    const label = (testStatus: TopicTestStatus | null) => {
      TestBed.resetTestingModule();
      const fixture = render(testStatus);
      fixture.componentInstance.questionCount = 20;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
      return [...(fixture.nativeElement.querySelector('.start-btn') as HTMLElement).querySelectorAll('span')].map((part) => part.textContent!.trim()).join(' ');
    };
    expect(label(status({ sheetsCompleted: 0, averageAccuracy: null }))).toBe('▶ Start 20 Qs');
    expect(label(status())).toBe('▶ Next sheet 20 Qs');
    expect(label(status({ state: 'eligible', sheetsRemaining: 0 }))).toBe('▶ Practise 20 Qs');
    expect(label(status({ state: 'passed', sheetsRemaining: 0 }))).toBe('▶ Practise 20 Qs');
  });

  it('shows the sheet being made, blocks a second tap, and shows a failure on the card', () => {
    const fixture = render(status());
    const card = fixture.componentInstance;
    card.starting = true;
    card.busy = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.start-btn') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Making your sheet…');
    expect(button.getAttribute('aria-busy')).toBe('true');

    card.starting = false;
    card.busy = false;
    card.error = "We couldn't make your sheet.";
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.start-error').textContent).toContain("couldn't make your sheet");
  });
});
