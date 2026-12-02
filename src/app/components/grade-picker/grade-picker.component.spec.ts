import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../services/auth.service';
import { OnboardingFlowService } from '../../services/onboarding-flow.service';
import { PracticeTopicCatalogService } from '../../services/practice-topic-catalog.service';
import { GradePickerComponent, pickerChoices } from './grade-picker.component';

describe('GradePickerComponent: Kindergarten as the child\'s syllabus names it', () => {
  it('offers LKG and UKG for Indian maths, K for US maths, all three for both', () => {
    expect(pickerChoices(['india']).slice(0, 3)).toEqual(['LKG', 'UKG', '1']);
    expect(pickerChoices(['us']).slice(0, 2)).toEqual(['K', '1']);
    expect(pickerChoices(['india', 'us']).slice(0, 4)).toEqual(['LKG', 'UKG', 'K', '1']);
    expect(pickerChoices([]).slice(0, 2)).toEqual(['K', '1']);
  });

  async function render(curricula: string[] | Error, onboardingGrade = '') {
    TestBed.configureTestingModule({
      imports: [GradePickerComponent],
      providers: [
        { provide: AuthService, useValue: { getStoredStudentId: () => 'kai' } },
        { provide: OnboardingFlowService, useValue: { getState: () => ({ grade: onboardingGrade }) } },
        {
          provide: PracticeTopicCatalogService,
          useValue: { curriculaFor: async () => { if (curricula instanceof Error) throw curricula; return curricula; } },
        },
      ],
    });
    const fixture = TestBed.createComponent(GradePickerComponent);
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((g) => picked.push(g));
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.grade-btn')];
    return { buttons, picked, text: buttons.map((b) => b.textContent?.replace(/\s+/g, ' ').trim()) };
  }

  it('shows LKG and UKG buttons to a child following Indian maths, and sends the one tapped', async () => {
    const { buttons, picked, text } = await render(['india'], 'UKG');
    expect(text.slice(0, 2)).toEqual(['LKG Pre-primary', 'UKG Pre-primary']);
    expect(text).not.toContain('K Kindergarten');
    expect(buttons[1].classList).toContain('suggested');
    buttons[0].click();
    expect(picked).toEqual(['LKG']);
  });

  it('shows only Kindergarten to a US child, and when the syllabus can\'t be read', async () => {
    expect((await render(['us'])).text[0]).toBe('K Kindergarten');
    TestBed.resetTestingModule();
    expect((await render(new Error('offline'))).text[0]).toBe('K Kindergarten');
  });
});
