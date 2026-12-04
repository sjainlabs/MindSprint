import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EnterPrintedAnswersPageComponent } from './enter-printed-answers-page.component';
import { AuthService } from '../services/auth.service';
import { LearningApiService, type PrintedSheetAwaitingAnswers } from '../services/learning-api.service';

const waitingSheet: PrintedSheetAwaitingAnswers = {
  worksheetId: 'pr_7K3QM9XA',
  printCode: '7K3Q-M9XA',
  title: 'Fractions practice',
  topicIds: ['fractions-intro'],
  questionCount: 10,
  printedAt: '2026-12-01T10:00:00.000Z',
};

describe('EnterPrintedAnswersPageComponent', () => {
  function render(sheets: PrintedSheetAwaitingAnswers[] = []) {
    const api = {
      getPrintedSheetsAwaitingAnswers: vi.fn(() => of({ sheets })),
      markWorksheetPrinted: vi.fn(() => of({ ...waitingSheet, answersLater: false })),
    };
    TestBed.configureTestingModule({
      imports: [EnterPrintedAnswersPageComponent],
      providers: [
        provideRouter([]),
        { provide: LearningApiService, useValue: api },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'stu-1' } },
      ],
    });
    const fixture = TestBed.createComponent(EnterPrintedAnswersPageComponent);
    fixture.detectChanges();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    return { page: fixture.componentInstance, fixture, navigate, api };
  }

  it('tidies a typed code into 7K3Q-M9XA form and opens that sheet', () => {
    const { page, navigate } = render();
    page.setCode('7k3q m9xa');
    expect(page.code()).toBe('7K3Q-M9XA');
    expect(page.ready()).toBe(true);
    page.open();
    expect(navigate).toHaveBeenCalledWith(['/practice/worksheet'], { queryParams: { code: '7K3Q-M9XA' } });
  });

  it('waits for all 8 characters, and drops ones a code never has', () => {
    const { page, navigate } = render();
    page.setCode('7K3Q-0O1');
    expect(page.code()).toBe('7K3Q');
    expect(page.ready()).toBe(false);
    page.open();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('lists the sheets waiting for answers, opens one with a tap, and takes one off the list', () => {
    const { page, fixture, navigate, api } = render([waitingSheet]);
    expect(api.getPrintedSheetsAwaitingAnswers).toHaveBeenCalledWith('stu-1');
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Waiting for answers (1)');
    expect(el.textContent).toContain('7K3Q-M9XA');

    page.openSheet(waitingSheet.printCode);
    expect(navigate).toHaveBeenCalledWith(['/practice/worksheet'], { queryParams: { code: '7K3Q-M9XA' } });

    page.dismiss(waitingSheet);
    expect(api.markWorksheetPrinted).toHaveBeenCalledWith('7K3Q-M9XA', false);
    expect(page.waiting()).toEqual([]);
  });
});
