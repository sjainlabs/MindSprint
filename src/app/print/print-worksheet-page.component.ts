import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MathTextComponent } from '../components/math-text/math-text.component';
import { AuthService } from '../services/auth.service';
import { LearningApiService, type PracticeWorksheetQuestion } from '../services/learning-api.service';
import { PracticeTopicCatalogService } from '../services/practice-topic-catalog.service';
import { YoungLearnerService } from '../shared/young-learner/young-learner.service';
import { kidChoices, type KidChoice } from '../shared/young-learner/kid-questions';
import { childGradeLabel } from '../shared/utils/school-grade';

interface PrintQuestion {
  prompt: string;
  answer: string;
  /** Answers to circle, for word answers in Kindergarten */
  choices: KidChoice[] | null;
}

const KID_COUNTS = [4, 6, 8, 10];
const COUNTS = [6, 8, 10, 12, 16, 20];

/**
 * A colourful worksheet to print: a header to write a name on, each question in its own coloured box
 * with room to answer, and an answer key on its own page. Kindergarten sheets are bigger and shorter,
 * with answers to circle and a row of stars to colour in. "Save ink" prints outlines only.
 */
@Component({
  selector: 'app-print-worksheet-page',
  standalone: true,
  imports: [MathTextComponent],
  templateUrl: './print-worksheet-page.component.html',
  styleUrls: ['./print-worksheet-page.component.css'],
})
export class PrintWorksheetPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(LearningApiService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(PracticeTopicCatalogService);
  private readonly young = inject(YoungLearnerService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly title = signal('Maths practice');
  readonly gradeLabel = signal('');
  readonly questions = signal<PrintQuestion[]>([]);
  readonly count = signal(10);
  readonly answerKey = signal(true);
  readonly inkSaver = signal(false);
  /** Kindergarten topic or child: bigger, shorter, answers to circle */
  readonly kid = signal(false);

  readonly counts = computed(() => (this.kid() ? KID_COUNTS : COUNTS));
  readonly stars = computed(() => this.questions().map((_q, i) => i));

  private topicIds: string[] = [];
  private grade = '';
  private level = 'Beginner';

  async ngOnInit(): Promise<void> {
    const query = this.route.snapshot.queryParamMap;
    this.topicIds = (query.get('topic') ?? '').split(',').map((id) => id.trim()).filter(Boolean);
    if (!this.topicIds.length) {
      this.error.set('Pick a topic to print from the practice page.');
      this.loading.set(false);
      return;
    }
    await Promise.all([this.catalog.loadMergedCatalogAsync(), this.young.load()]);
    const topics = this.topicIds
      .map((id) => this.catalog.getCatalog().find((t) => t.id.toLowerCase() === id.toLowerCase()))
      .filter((t) => !!t);
    const first = topics[0];
    const topicGrade = first?.cbseGrade ?? null;
    this.kid.set(topicGrade === 0 || this.young.preReader());
    this.grade = query.get('grade') ?? (topicGrade !== null ? String(topicGrade) : '');
    this.level = first?.practiceLevel ?? 'Beginner';
    this.title.set(topics.length > 1 ? 'Mixed practice' : (first?.name ?? 'Maths practice'));
    this.gradeLabel.set(topicGrade === null ? '' : topicGrade === 0 ? 'Kindergarten' : childGradeLabel(String(topicGrade)));
    const asked = Number(query.get('count'));
    this.count.set(this.counts().includes(asked) ? asked : this.kid() ? 6 : 10);
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const sheet = await firstValueFrom(
        this.api.createPracticeWorksheetV1({
          studentId: this.auth.getStoredStudentId() ?? undefined,
          grade: this.grade || 'K',
          topic: this.topicIds,
          level: this.level,
          questionCount: this.count(),
          source: 'print',
        }),
      );
      this.questions.set(
        sheet.questions.map((q: PracticeWorksheetQuestion & { correctAnswer?: string }) => ({
          prompt: q.prompt,
          answer: String(q.correctAnswer ?? ''),
          choices: this.kid() ? kidChoices(q.prompt) : null,
        })),
      );
    } catch (err) {
      this.error.set((err as { error?: { error?: { message?: string } } })?.error?.error?.message ?? 'We couldn\'t make the worksheet. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  setCount(value: string): void {
    this.count.set(Number(value));
    void this.load();
  }

  print(): void {
    window.print();
  }
}
