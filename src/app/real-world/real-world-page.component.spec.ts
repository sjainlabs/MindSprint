import { TestBed } from '@angular/core/testing';
import { RealWorldPageComponent } from './real-world-page.component';
import { emi } from './real-world-math';

describe('RealWorldPageComponent', () => {
  it('works out the loan, and marks a quick question with its tolerance', () => {
    const page = TestBed.runInInjectionContext(() => new RealWorldPageComponent());
    page.setCurrency('INR');
    expect(page.loan()).toBe(2_000_000);
    expect(page.monthly()).toBeCloseTo(emi(2_000_000, 8.5, 240), 6);
    expect(page.interest()).toBeCloseTo(page.totalPaid() - 2_000_000, 6);
    page.loanRaw.set(99_999_999);
    expect(page.loan()).toBe(10_000_000);

    page.selectTab('graph');
    const q = page.question()!;
    page.given.set(String(q.answer));
    page.check();
    expect(page.verdict()).toBe('right');
    page.given.set(String(q.answer + 1));
    page.check();
    expect(page.verdict()).toBe('wrong');
  });

  it('summarises typed numbers', () => {
    const page = TestBed.runInInjectionContext(() => new RealWorldPageComponent());
    page.dataText.set('4, 8, 6, 2');
    expect(page.summary()).toMatchObject({ mean: 5, median: 5, range: 6 });
  });
});
