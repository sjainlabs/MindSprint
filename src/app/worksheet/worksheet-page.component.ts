import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom, take } from 'rxjs';
import { Location } from '@angular/common';
import {
  LearningApiService,
  PracticeWorksheetQuestion,
  PracticeWorksheetResponse,
  EnhancedWorksheetResponseV2,
  EnhancedWorksheetQuestionV2,
} from '../services/learning-api.service';
import { AuthService } from '../services/auth.service';
import { OnboardingFlowService } from '../services/onboarding-flow.service';
import { type EnhancedTopic } from '../services/practice-config.service';
import { HoursMinutesPipe, describeDuration } from '../shared/utils/duration';
import { worksheetLevel } from '../shared/utils/practice-level';
import { AppMascotComponent } from '../shared/components/app-mascot/app-mascot.component';
import { AppRewardStarsComponent } from '../shared/components/app-reward-stars/app-reward-stars.component';
import { triggerConfetti } from '../shared/utils/confetti';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PracticeTopicCatalogService } from '../services/practice-topic-catalog.service';
import {QuestionRendererComponent} from '../question-renderer/question-renderer.component';
import { QuestionVisualComponent } from '../shared/components/question-visual.component';
import { TopicTestService } from '../services/topic-test.service';
import { TopicTestCardComponent } from '../components/topic-test-card/topic-test-card.component';
import { ResultsRewardsComponent } from '../rewards/results-rewards.component';
import { YoungLearnerService } from '../shared/young-learner/young-learner.service';
import { StudyGuideService } from '../services/study-guide.service';
import { KidStickerComponent } from '../shared/young-learner/kid-sticker.component';
import { KidSoundsService } from '../shared/young-learner/kid-sounds.service';
import { RocketTrackComponent } from '../shared/young-learner/rocket-track.component';
import { RocketLaunchComponent } from '../shared/young-learner/rocket-launch.component';
import { NumberToolsComponent } from '../shared/manipulatives/number-tools.component';
import { pickTool } from '../shared/manipulatives/pick-tool';

interface WorksheetNavState {
  worksheet?: any;
  questionCount?: number;
  // New EnhancedSyllabus format (multi-topic with EnhancedTopic objects)
  selectedGrade?: string;
  selectedTopics?: EnhancedTopic[] | string[];  // Union type: EnhancedTopic[] OR string[]
  selectedLevel?: string;
}

@Component({
  selector: 'app-clean-worksheet-page',
  standalone: true,
  imports: [CommonModule, FormsModule, KidStickerComponent, RocketTrackComponent, RocketLaunchComponent, NumberToolsComponent, AppMascotComponent, AppRewardStarsComponent, QuestionRendererComponent, QuestionVisualComponent, TopicTestCardComponent, RouterLink, ResultsRewardsComponent, HoursMinutesPipe],
  templateUrl: './worksheet-page.component.html',
  styleUrls: ['./worksheet-page.component.css'],
})
export class WorksheetPageComponent implements OnInit {
  private readonly api = inject(LearningApiService);
  private readonly authService = inject(AuthService);
  private readonly onboarding = inject(OnboardingFlowService);
  private readonly topicTests = inject(TopicTestService);
  protected readonly location = inject(Location);
  private readonly route = inject(ActivatedRoute);
  private readonly catalog = inject(PracticeTopicCatalogService);

  /** A printed sheet to type the answers in for, by the code on the paper (?code=7K3Q-M9XA) */
  private printedCode = this.route.snapshot.queryParamMap.get('code')?.trim() ?? '';
  /** The printed sheet's topics, so titles, guides and "Try another" follow them */
  private readonly printedTopics = signal<EnhancedTopic[]>([]);
  /** True while the page shows a sheet that was done on paper */
  readonly fromPaper = signal(false);
  /** The code didn't open a sheet: offer to type it again rather than make a random sheet */
  readonly codeError = signal(false);

  // V1 & V2 Support
  readonly worksheet = signal<PracticeWorksheetResponse | null>(null);
  readonly worksheetV2 = signal<EnhancedWorksheetResponseV2 | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly answers = signal<Record<string, string | number | string[]>>({});
  readonly results = signal<any | null>(null);
  protected readonly young = inject(YoungLearnerService);
  protected readonly sounds = inject(KidSoundsService);

  /* ---------------- K–2: the worksheet as a rocket adventure, one question at a time ---------------- */
  readonly kidIndex = signal(0);
  readonly kidCheer = signal('');
  private readonly cheers = ['Great job! 🌟', 'Super! ⭐', 'Way to go! 🎉', 'Awesome! 🚀', 'You did it! 💫', 'Nice one! 🌈'];
  readonly kidQuestion = computed(() => this.questions()[this.kidIndex()] ?? null);
  /** The hands-on tool that fits this question (ten frames, number line or blocks), or null */
  readonly kidTool = computed(() => pickTool(this.kidQuestion()?.prompt ?? ''));
  readonly helperOpen = signal(false);
  readonly kidIsLast = computed(() => this.kidIndex() >= this.questions().length - 1);
  /** Right answers on the finished sheet, for the stars */
  readonly kidStars = computed(() => (this.results()?.results ?? []).filter((r: { correct: boolean }) => r.correct).length);

  isAnswered(id: string): boolean {
    return String(this.answers()[id] ?? '').trim().length > 0;
  }

  kidNext(): void {
    const q = this.kidQuestion();
    if (!q || !this.isAnswered(q.id)) return;
    this.sounds.pop();
    if (this.kidIsLast()) {
      void this.submitWorksheet();
      return;
    }
    this.kidCheer.set(this.cheers[this.kidIndex() % this.cheers.length]);
    setTimeout(() => this.kidCheer.set(''), 1100);
    this.kidIndex.update((i) => i + 1);
    this.helperOpen.set(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  kidBack(): void {
    this.kidIndex.update((i) => Math.max(0, i - 1));
  }
  private readonly guides = inject(StudyGuideService);
  /** Kindergarten: one idea for the grown-up to try with the child, from the topic's study guide */
  readonly togetherTip = signal<string | null>(null);

  /** Exact time for the results tooltip. */
  readonly describeDuration = describeDuration;

  // Mascot UI state
  readonly currentMascot = signal('penguin');
  readonly mascotNames = { penguin: 'Pip the Penguin', lion: 'Leo the Lion', monkey: 'Momo the Monkey', turtle: 'Tilly the Turtle', zebra: 'Zee the Zebra' } as Record<string,string>;

  // V2.0 derived values
  readonly isV2Worksheet = computed(() => this.worksheetV2() !== null);
  readonly questionsV2 = computed<EnhancedWorksheetQuestionV2[]>(() => this.worksheetV2()?.questions ?? []);


  // Topic names and "Kindergarten" rather than the server's "Grade 0 number-tracing"
  readonly worksheetTitle = computed(() => {
    const names = this.selectedTopicsLabel();
    return names ? `${names} practice` : (this.worksheet()?.title ?? 'Worksheet');
  });
  readonly worksheetDescription = computed(() => {
    if (!this.selectedTopicsLabel()) return this.worksheet()?.instructions ?? 'Loading worksheet instructions...';
    return `${this.gradeText(this.selectedGrade())} questions. Take your time and show your steps if needed.`;
  });
  /** Query for the print page: the same topics and number of questions, on paper */
  readonly printQuery = computed(() => ({
    topic: this.selectedTopics().filter((id) => id !== 'General Practice').join(','),
    count: this.questions().length || this.selectedQuestionCount(),
  }));
  readonly questions = computed<PracticeWorksheetQuestion[]>(() => this.worksheet()?.questions ?? []);

  readonly incomingState = computed(() => {
    return this.location.getState() as WorksheetNavState;
  });

  // New: EnhancedTopic-based properties
  readonly selectedTopicsArray = computed(() => {
    if (this.printedTopics().length) return this.printedTopics();
    const state = this.incomingState();
    // Check if selectedTopics is an array of EnhancedTopic objects (new format)
    if (Array.isArray(state.selectedTopics) && state.selectedTopics.length > 0) {
      const first = state.selectedTopics[0];
      // If first item has cbseGrade property, it's EnhancedTopic[] (new format)
      if (first && typeof first === 'object' && 'cbseGrade' in first) {
        return (state.selectedTopics as unknown as EnhancedTopic[]);
      }
    }
    return [];
  });

  readonly selectedGrade = computed(() => {
    const topicsArray = this.selectedTopicsArray();
    // If using new format with EnhancedTopic objects
    if (topicsArray.length > 0) {
      return String(topicsArray[0].cbseGrade);
    }

    // Fallback to old format
    const state = this.incomingState();
    return state.selectedGrade ?? this.onboarding.getState().grade ?? '4';
  });

  readonly selectedTopics = computed(() => {
    const topicsArray = this.selectedTopicsArray();
    // If using new format, extract topic IDs
    if (topicsArray.length > 0) {
      return topicsArray.map((t) => t.id);
    }

    // Fallback to old format (string array)
    const state = this.incomingState();
    const selectedTopicsValue = state.selectedTopics;
    if (
      Array.isArray(selectedTopicsValue) &&
      selectedTopicsValue.length > 0 &&
      typeof selectedTopicsValue[0] === 'string'
    ) {
      return selectedTopicsValue as string[];
    }

    return ['General Practice'];
  });

  readonly selectedLevel = computed(() => {
    const topicsArray = this.selectedTopicsArray();
    // Topics from different grades or levels make a mixed sheet
    if (topicsArray.length > 0) {
      return worksheetLevel(topicsArray);
    }

    // Fallback to old format
    const state = this.incomingState();
    return state.selectedLevel ?? 'Beginner';
  });

  readonly selectedQuestionCount = computed(() =>
    this.incomingState().questionCount ?? this.young.roundSize(10)
  );

  // Mascot reaction based on accuracy
  readonly mascotReaction = computed(() => {
    const accuracy = this.results()?.accuracy;
    if (accuracy === undefined) return null;
    if (accuracy >= 80) return { emoji: '🎉', message: 'Amazing job! You\'re a superstar!' };
    if (accuracy >= 50) return { emoji: '😊', message: 'Great effort! Keep practicing!' };
    return { emoji: '💪', message: 'Nice try! You\'ll do even better next time!' };
  });



  async ngOnInit(): Promise<void> {
    // Kindergarten gets 5-question sheets and a sticker, so know the grade first
    await this.young.load();
    this.loadTogetherTip();
    await this.loadWorksheet();
  }

  private loadTogetherTip(): void {
    const topicId = this.selectedTopics()[0];
    if (!this.young.preReader() || !topicId || topicId === 'General Practice') return;
    this.guides.topicGuide(topicId).pipe(take(1)).subscribe({
      next: (res) => this.togetherTip.set(res.guide.practiceTogether?.[0] ?? null),
      error: () => undefined,
    });
  }

  /** "Kindergarten" rather than "Grade 0" */
  gradeText(grade: string): string {
    return grade === '0' || grade.toUpperCase() === 'K' ? 'Kindergarten' : `Grade ${grade}`;
  }

  async loadWorksheet(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set('');
    this.results.set(null);

    try {
      if (this.printedCode) {
        await this.loadPrintedWorksheet(this.printedCode);
        return;
      }
      this.fromPaper.set(false);
      const payload = {
        studentId: this.authService.getStoredStudentId() ?? undefined,
        grade: this.selectedGrade(),
        topic: this.selectedTopics(),
        level: this.selectedLevel(),
        questionCount: this.selectedQuestionCount(),
        source: 'practice' as const,
      };

      const worksheet = await firstValueFrom(this.api.createPracticeWorksheetV1(payload));

      if (!worksheet) {
        this.errorMessage.set('Worksheet was not returned by backend.');
        this.worksheet.set(null);
        this.answers.set({});
        return;
      }

      this.worksheet.set(worksheet);

      const initialAnswers: Record<string, string> = {};
      for (const question of worksheet.questions) {
        initialAnswers[question.id] = '';
      }
      this.answers.set(initialAnswers);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Unable to load worksheet.');
      this.worksheet.set(null);
      this.answers.set({});
    } finally {
      this.loading.set(false);
    }
  }

  /** The sheet done on paper, once; "Try another" after it makes a new sheet on the same topics */
  private async loadPrintedWorksheet(code: string): Promise<void> {
    this.printedCode = '';
    this.codeError.set(false);
    try {
      // Topic names only label the page, so the sheet still opens if the topic list can't load
      const [worksheet] = await Promise.all([
        firstValueFrom(this.api.getPrintedWorksheet(code)),
        this.catalog.loadMergedCatalogAsync().catch(() => undefined),
      ]);
      const ids = new Set((worksheet.topicIds ?? []).map((id) => String(id).toLowerCase()));
      this.printedTopics.set(this.catalog.getCatalog().filter((topic) => ids.has(String(topic?.id ?? '').toLowerCase())));
      this.fromPaper.set(true);
      this.worksheet.set(worksheet);
      this.answers.set(Object.fromEntries(worksheet.questions.map((question) => [question.id, ''])));
    } catch (error) {
      const message = (error as { error?: { error?: { message?: string } } })?.error?.error?.message;
      this.codeError.set(true);
      this.errorMessage.set(message ?? 'We couldn\'t open that worksheet. Check the code and try again.');
      this.worksheet.set(null);
      this.answers.set({});
    }
  }

  setAnswer(id: string, value: string | number | string[]) {
    this.answers.set({ ...this.answers(), [id]: value });
  }


  answeredCount(): number {
    return Object.values(this.answers()).filter((answer) => String(answer).trim().length > 0).length;
  }

  async submitWorksheet(): Promise<void> {
    this.loading.set(true);


      const worksheetId = this.worksheet()?.worksheetId;
      const studentId = this.authService.getStoredStudentId();

      if (!worksheetId || !studentId) {
        this.errorMessage.set('Missing worksheet or student ID.');
        return;
      }

      const idempotencyKey = crypto.randomUUID();
      const payload = {
      worksheetId,
      studentId,
      answers: Object.fromEntries(
        Object.entries(this.answers()).map(([key, value]) => [key, String(value)])
      )
    };

      await this.retrySubmit(payload, idempotencyKey);

//       const submission: any = await firstValueFrom(
//         await this.api.submitPracticeWorksheetV1({
//           worksheetId,
//           studentId,
//           answers: Object.fromEntries(
//             Object.entries(this.answers()).map(([key, value]) => [key, String(value)])
//           )
//         })
//       );
//
// // Store full worksheet submission results
//       this.results.set(submission);
//
//       // Trigger confetti animation on successful submission
//       setTimeout(() => {
//         triggerConfetti(2000);
//       }, 300);
//
//     } catch (error) {
//       this.errorMessage.set('Unable to submit worksheet.');
//     } finally {
//       this.loading.set(false);
//     }
  }

private async retrySubmit(
      payload: any,
      idempotencyKey: string,
      retries = 5,
      delay = 300
  ): Promise<void> {

      try {
        const submission = await firstValueFrom(
          await this.api.submitPracticeWorksheetV1(payload, idempotencyKey)
        );

        this.results.set(submission);
        this.refreshTopicTestStatus(payload.studentId);

        setTimeout(() => triggerConfetti(2000), 300);
    this.loading.set(false);
    return;

  } catch (err) {
      if (retries > 0) {
        await new Promise(res => setTimeout(res, delay));
        return this.retrySubmit(payload, idempotencyKey, retries - 1, delay * 2);
      }

      this.errorMessage.set('Unable to submit worksheet after retries.');
      this.loading.set(false);
    }
  }


  // Topic test progress for this worksheet's topics, refreshed once after each submission.
  readonly topicTestStatuses = computed(() =>
    this.selectedTopics()
      .map((id) => this.topicTests.statusFor(id))
      .filter((s) => s !== null),
  );

  private refreshTopicTestStatus(studentId: string): void {
    const topics = this.selectedTopics();
    const request = topics.length === 1
      ? this.topicTests.getStatus(studentId, topics[0].toLowerCase())
      : this.topicTests.getStatus(studentId);
    request.catch(() => undefined);
  }

  /** One study-guide link per topic on this worksheet. */
  readonly guideLinks = computed(() => {
    const named = this.selectedTopicsArray();
    if (named.length) return named.map((t) => ({ id: t.id, name: t.name }));
    return this.selectedTopics()
      .filter((id) => id !== 'General Practice')
      .map((id) => ({ id, name: id }));
  });

  selectedTopicsLabel = computed(() => {
    const arr = this.selectedTopicsArray() ?? [];
    return arr.map(t => t.name).join(', ');
  });
  showCorrect = signal<Record<string, boolean>>({});

  toggleCorrect(id: string) {
    this.showCorrect.update(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  }

}
