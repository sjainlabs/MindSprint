import { Component, EventEmitter, Injector, Input, OnInit, Output, inject, signal } from '@angular/core';
import { OnboardingFlowService } from '../../services/onboarding-flow.service';
import { AuthService } from '../../services/auth.service';
import { PracticeTopicCatalogService } from '../../services/practice-topic-catalog.service';

const NUMBERED = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const GRADE_CHOICES = ['K', ...NUMBERED];

/**
 * Kindergarten as the child's syllabus names it: LKG and UKG for Indian maths, K for US maths (or
 * when the syllabus isn't known), all three for a child following both.
 */
export const pickerChoices = (curricula: readonly string[]): string[] => {
  const india = curricula.includes('india');
  const us = curricula.includes('us');
  if (india && !us) return ['LKG', 'UKG', ...NUMBERED];
  if (india && us) return ['LKG', 'UKG', 'K', ...NUMBERED];
  return GRADE_CHOICES;
};

/** Big grade buttons (K–12) for when an API says GRADE_REQUIRED. Pre-highlights the onboarding grade. */
@Component({
  selector: 'app-grade-picker',
  standalone: true,
  template: `
    <div class="grade-grid">
      @for (g of choices(); track g) {
        <button type="button" class="grade-btn" [class.suggested]="g === suggested()" [disabled]="busy" (click)="picked.emit(g)">
          {{ g }}
          <span class="grade-sub">{{ g === 'K' ? 'Kindergarten' : g === 'LKG' || g === 'UKG' ? 'Pre-primary' : 'Grade' }}</span>
        </button>
      }
    </div>
  `,
  styles: [
    `
      .grade-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 10px; }
      .grade-btn {
        border: 2px solid #e2e8f0;
        background: #fff;
        border-radius: 14px;
        padding: 12px 6px;
        font-size: 1.5rem;
        font-weight: 800;
        color: #1e1b4b;
        cursor: pointer;
        display: grid;
        gap: 2px;
      }
      .grade-btn.suggested { border-color: #6c63ff; background: #f5f3ff; }
      .grade-sub { font-size: 0.7rem; font-weight: 700; color: #64748b; }
    `,
  ],
})
export class GradePickerComponent implements OnInit {
  private readonly onboarding = inject(OnboardingFlowService);

  private readonly injector = inject(Injector);

  @Input() busy = false;
  /** 'LKG', 'UKG', 'K' or '1'–'12'. LKG and UKG are both Kindergarten (grade 0) to the app. */
  @Output() picked = new EventEmitter<string>();

  readonly choices = signal<string[]>(GRADE_CHOICES);
  readonly suggested = signal('');

  ngOnInit(): void {
    const raw = this.onboarding.getState().grade ?? '';
    if (/^lkg/i.test(raw)) this.suggested.set('LKG');
    else if (/^ukg/i.test(raw)) this.suggested.set('UKG');
    else if (/^k|kinder/i.test(raw)) this.suggested.set('K');
    else {
      const n = raw.match(/\d+/)?.[0];
      if (n && GRADE_CHOICES.includes(n)) this.suggested.set(n);
    }
    void this.loadSyllabus();
  }

  /** The child's syllabus decides how Kindergarten is named; K stays if it can't be read */
  private async loadSyllabus(): Promise<void> {
    try {
      const studentId = this.injector.get(AuthService).getStoredStudentId();
      if (!studentId) return;
      const curricula = await this.injector.get(PracticeTopicCatalogService).curriculaFor(studentId);
      this.choices.set(pickerChoices(curricula));
      // A Kindergarten suggestion follows the names shown
      if (this.suggested() === 'K' && !this.choices().includes('K')) this.suggested.set('');
    } catch {
      // Keep K
    }
  }
}
