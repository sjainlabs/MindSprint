import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MathTextComponent } from '../components/math-text/math-text.component';
import { AuthService } from '../services/auth.service';
import { LearningApiService, type PracticeWorksheetQuestion } from '../services/learning-api.service';
import { PracticeTopicCatalogService } from '../services/practice-topic-catalog.service';
import { JourneyService } from '../services/journey.service';
import { YoungLearnerService } from '../shared/young-learner/young-learner.service';
import { kidChoices, type KidChoice } from '../shared/young-learner/kid-questions';
import { childGradeLabel } from '../shared/utils/school-grade';
import { QuestionVisualComponent } from '../shared/components/question-visual.component';

interface PrintQuestion {
  prompt: string;
  answer: string;
  /** Answers to circle, for word answers in Kindergarten */
  choices: KidChoice[] | null;
  /** The question's picture, printed with it */
  visual: unknown;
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
  imports: [MathTextComponent, QuestionVisualComponent],
  templateUrl: './print-worksheet-page.component.html',
  styleUrls: ['./print-worksheet-page.component.css'],
})
export class PrintWorksheetPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(LearningApiService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(PracticeTopicCatalogService);
  private readonly young = inject(YoungLearnerService);
  private readonly journey = inject(JourneyService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly title = signal('Maths practice');
  readonly gradeLabel = signal('');
  readonly questions = signal<PrintQuestion[]>([]);
  /** The code printed on the sheet, to type the answers in later */
  readonly printCode = signal('');
  /** Where to type them in */
  readonly enterAnswersUrl = `${window.location.origin}${window.location.pathname}#/practice/printed`;
  readonly count = signal(10);
  readonly answerKey = signal(true);
  readonly inkSaver = signal(false);
  /** "We'll type the answers in later": keeps the printed sheet on the child's waiting list */
  readonly answersLater = signal(true);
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
      this.printCode.set(sheet.printCode ?? '');
      this.questions.set(
        sheet.questions.map((q: PracticeWorksheetQuestion & { correctAnswer?: string }) => ({
          prompt: q.prompt,
          answer: String(q.correctAnswer ?? ''),
          choices: this.kid() ? kidChoices(q.prompt) : null,
          visual: (q.metadata as { visual?: unknown } | undefined)?.visual ?? null,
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
    this.markPrinted();
    window.print();
  }

  /** Ctrl+P or the browser menu prints the sheet too */
  @HostListener('window:beforeprint')
  onBeforePrint(): void {
    this.markPrinted();
  }

  private readonly printedCodes = new Set<string>();

  /** Changed after printing, the choice is saved for the sheet already printed too */
  setAnswersLater(later: boolean): void {
    this.answersLater.set(later);
    const code = this.printCode();
    if (code && this.printedCodes.has(code)) this.api.markWorksheetPrinted(code, later).subscribe({ error: () => undefined });
  }

  /**
   * Previews use up nothing: the questions only count as the child's, and the code only works, once
   * the sheet is printed. If this fails the paper still prints; its code just won't find it.
   */
  private markPrinted(): void {
    const code = this.printCode();
    if (!code || this.printedCodes.has(code)) return;
    this.printedCodes.add(code);
    this.journey.track(this.answersLater() ? 'worksheet.printed.answers-later' : 'worksheet.printed');
    this.api.markWorksheetPrinted(code, this.answersLater()).subscribe({ error: () => this.printedCodes.delete(code) });
  }
}
