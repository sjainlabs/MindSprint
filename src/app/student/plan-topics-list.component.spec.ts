import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PlanTopicsListComponent } from './plan-topics-list.component';
import type { TopicStanding } from '../services/learning-plan.service';

const topic = (topicId: string, topicName: string, category: string, extra: Partial<TopicStanding> = {}): TopicStanding => ({
  topicId, topicName, category, grade: 3, band: 'D', practiceLevel: 'Elementary', strand: 'Operations',
  description: `About ${topicName}`, example: { prompt: `Example for ${topicName}`, answer: '1' },
  status: 'not-started', score: null, evidenceCount: 0, trend: 'new', slow: false, averageSecondsPerQuestion: null,
  targetSecondsPerQuestion: 30, lastPractisedAt: null, daysSincePractice: null, testState: null, ...extra,
});

describe('PlanTopicsListComponent', () => {
  // In teaching order, as the backend sends them
  const topics = [
    topic('fractions-intro', 'What Is a Fraction?', 'Fractions'),
    topic('addition-4-digit', '4-Digit Addition', 'Addition'),
    topic('fractions-compare', 'Comparing Fractions', 'Fractions'),
  ];

  const render = () => {
    TestBed.configureTestingModule({ imports: [PlanTopicsListComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(PlanTopicsListComponent);
    fixture.componentRef.setInput('topics', topics);
    fixture.detectChanges();
    return fixture;
  };

  it('groups a grade by kind of maths, keeping the teaching order, with each example under its name', () => {
    const fixture = render();
    const element = fixture.nativeElement as HTMLElement;
    expect([...element.querySelectorAll('h3.category')].map((h) => h.textContent?.replace(/\s*·.*/s, '').trim())).toEqual(['Addition', 'Fractions']);
    expect([...element.querySelectorAll('.name')].map((n) => n.textContent?.trim())).toEqual(['4-Digit Addition', 'What Is a Fraction?', 'Comparing Fractions']);
    expect(element.textContent).toContain('e.g.');
    expect(element.textContent).toContain('Example for Comparing Fractions');
    expect(element.textContent).toContain('About What Is a Fraction?');
  });

  it('shows one list in learning order on request', () => {
    const fixture = render();
    fixture.componentInstance.inOrder.set(true);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('h3.category').length).toBe(0);
    expect([...element.querySelectorAll('.name')].map((n) => n.textContent?.trim())).toEqual(['What Is a Fraction?', '4-Digit Addition', 'Comparing Fractions']);
  });
});
