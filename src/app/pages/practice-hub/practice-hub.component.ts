import {Component, inject, OnInit, signal, computed, Input} from '@angular/core';
import { byTeachingOrder, groupByCategory } from '../../shared/topics/topic-order';
import { MIXED_PRACTICE_LEVEL, worksheetLevel } from '../../shared/utils/practice-level';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { LearningApiService } from '../../services/learning-api.service';
import { PracticeTopicCatalogService } from '../../services/practice-topic-catalog.service';
import { TopicTestService } from '../../services/topic-test.service';
import { kindergartenYear, usesKgYears } from '../../shared/utils/school-grade';
import { YoungLearnerService } from '../../shared/young-learner/young-learner.service';

import { AppMascotComponent } from '../../shared/components/app-mascot/app-mascot.component';
import { AppPracticeCardComponent } from '../../shared/components/app-practice-card/app-practice-card.component';
import { AppDailyGoalComponent } from '../../shared/components/app-daily-goal/app-daily-goal.component';
import { AppRewardStarsComponent } from '../../shared/components/app-reward-stars/app-reward-stars.component';
import {EnhancedTopic} from '../../services/practice-config.service';
import { sortBands } from '../../shared/utils/bands';

@Component({
  selector: 'app-practice-hub',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AppMascotComponent,
    AppPracticeCardComponent,
    AppDailyGoalComponent,
    RouterLink,
  ],
  templateUrl: './practice-hub.component.html',
  styleUrls: ['./practice-hub.component.css'],
})
export class PracticeHubComponent implements OnInit {
  private readonly api = inject(LearningApiService);
  protected readonly auth = inject(AuthService);
  private readonly catalog = inject(PracticeTopicCatalogService);
  private readonly young = inject(YoungLearnerService);
  /** Name Kindergarten topics as LKG or UKG work (children following Indian maths) */
  readonly kgYears = signal(false);
  /** Kindergarten for children on Indian maths: show LKG or UKG topics only, or both */
  readonly kgYearFilter = signal<'all' | 'LKG' | 'UKG'>('all');
  readonly kgYearOptions: Array<{ value: 'all' | 'LKG' | 'UKG'; label: string; tip: string }> = [
    { value: 'all', label: 'Both', tip: 'Every Kindergarten topic' },
    { value: 'LKG', label: 'LKG', tip: 'Lower KG: counting and numbers to 10' },
    { value: 'UKG', label: 'UKG', tip: 'Upper KG: numbers to 20, adding and taking away' },
  ];
  /** The LKG/UKG toggle shows while browsing Kindergarten */
  readonly showKgYearFilter = computed(() => this.kgYears() && !this.isSearching() && this.browseBy() === 'grade' && this.selectedGrade() === 0);
  protected readonly topicTests = inject(TopicTestService);
  protected readonly router = inject(Router);

  // ── Loading state ────────────────────────────────────────────────────────────
  syllabusLoading = signal(true);
  syllabusError = signal('');

  // ── Dynamic modular topics & skills ──────────────────────────────────────────
  topics = signal<any[]>([]);
  selectedTopics = signal<any[]>([]);
  selectedGrade = signal<number | null>(null);

  questionCount = signal(20);
  /** Printed sheets waiting for their answers to be typed in */
  printedWaiting = signal(0);
  generatingWorksheet = signal(false);
  worksheetError = signal('');
  /** The card whose Start was tapped, while its sheet is being made */
  readonly startingTopicId = signal<string | null>(null);
  /** A Start that failed, shown on that card rather than at the bottom of the page */
  readonly cardError = signal<{ topicId: string; message: string } | null>(null);
  topicSearch = signal('');

  // Mascot + daily goals
  currentMascot = signal('penguin');
  mascotNames: Record<string, string> = {
    penguin: 'Pip the Penguin',
    lion: 'Leo the Lion',
    monkey: 'Momo the Monkey',
    turtle: 'Tilly the Turtle',
    zebra: 'Zee the Zebra'
  };

  @Input() topic!: EnhancedTopic;

  dailyGoals = signal([
    { title: 'Solve 10 questions today', emoji: '🎯' },
    { title: 'Earn 1 badge', emoji: '⭐' },
    { title: 'Complete 1 worksheet', emoji: '🐧' },
  ]);

  /** Browse topics by school grade or by band */
  browseBy = signal<'grade' | 'band'>('grade');
  selectedBand = signal<string | null>(null);

  // ── Derived values ───────────────────────────────────────────────────────────
  allowedBands = computed(() => sortBands(this.topics().map(t => t.band)));

  allowedGrades = computed(() => {
    const all = this.topics();
    if (!all.length) return [];
    const gradeSet = new Set(all.map(t => t.cbseGrade));
    return Array.from(gradeSet).sort((a, b) => a - b);
  });

  // filteredTopics = computed(() => {
  //   const grade = this.selectedGrade();
  //   const all = this.topics();
  //   if (grade == null) return [];
  //   return all.filter(t => t.cbseGrade === grade);
  // });

  filteredTopics = computed(() => {
    const grade = this.selectedGrade();
    const search = this.topicSearch().trim().toLowerCase();
    const all = this.topics();

    let result = all;

    // 🔍 Search across ALL grades
    if (search.length > 0) {
      result = result.filter(t =>
        t.name.toLowerCase().includes(search) ||
        t.id.toLowerCase().includes(search)
      );
      return result; // search overrides grade filter
    }

    // 🏫 Grade filter (default), or band
    if (this.browseBy() === 'band') {
      const band = this.selectedBand();
      result = result.filter(t => t.band === band).sort((a, b) => a.cbseGrade - b.cbseGrade);
    } else if (grade != null) {
      result = result.filter(t => t.cbseGrade === grade);
      const year = this.kgYearFilter();
      if (grade === 0 && this.kgYears() && year !== 'all') result = result.filter(t => kindergartenYear(t) === year);
    }

    // In the order the plan teaches them; optional challenge topics after the grade's core topics
    const ordered = [...result].sort((a, b) =>
      byTeachingOrder({ grade: a.cbseGrade, order: a.order, name: a.name }, { grade: b.cbseGrade, order: b.order, name: b.name }));
    return [...ordered.filter(t => !t.challenge), ...ordered.filter(t => t.challenge)];
  });

  /**
   * The cards under clean headings: by kind of maths (Addition, Fractions…) inside a grade, or by
   * grade when browsing a band or searching across grades, which mixes grades
   */
  readonly trackGroup = (_index: number, group: { key: string }) => group.key;

  topicGroups = computed(() => {
    const topics = this.filteredTopics();
    if (this.isSearching() || this.browseBy() === 'band') {
      const byGrade = new Map<number, EnhancedTopic[]>();
      for (const t of topics) byGrade.set(t.cbseGrade, [...(byGrade.get(t.cbseGrade) ?? []), t]);
      return [...byGrade.entries()].sort((a, b) => a[0] - b[0])
        .map(([grade, list]) => ({ key: `grade-${grade}`, title: `Grade ${this.gradeLabel(grade)}`, topics: list }));
    }
    return groupByCategory(topics, (t) => t.category).map((group) => ({ key: group.category, title: group.category, topics: group.topics }));
  });


  // ── Lifecycle ────────────────────────────────────────────────────────────────
  async ngOnInit(): Promise<void> {
    const studentId = this.auth.getStoredStudentId();
    if (!studentId) {
      await this.router.navigate(['/access-code']);
      return;
    }
    // A count on the "Enter answers" link; the link works without it
    this.api.getPrintedSheetsAwaitingAnswers?.(studentId).subscribe({
      next: ({ sheets }) => this.printedWaiting.set(sheets?.length ?? 0),
      error: () => undefined,
    });
    // ⭐ Load dynamic catalog first
    await this.catalog.loadMergedCatalogAsync();

    await this.loadDynamicTopics(studentId);
  }

  // ── Load dynamic modular topics + skills ─────────────────────────────────────
  async loadDynamicTopics(studentId: string): Promise<void> {
    this.syllabusLoading.set(true);
    this.syllabusError.set('');


    try {
      // 1. Load static modular topics from FE catalog
      // Shared maths plus the topics of the school maths this child follows
      const staticTopics = await this.catalog.catalogFor(studentId);
      // Kindergarten: 5-question sheets unless a grown-up picks more
      await this.young.load();
      if (this.young.preReader() && this.questionCount() === 20) this.questionCount.set(5);
      // LKG and UKG are Indian names: only children following Indian maths see them
      this.kgYears.set(usesKgYears(await this.catalog.curriculaFor(studentId)));

      // 2. Each topic's sheets done, accuracy and test progress (shown on its card)
      const insights = await this.api.getFullInsights(studentId).catch(() => null);
      this.topicTests.ingest(insights?.topicTests);

      this.topics.set(staticTopics);
      this.syllabusLoading.set(false);

      // Auto-select first grade
      const grades = this.allowedGrades();
      if (grades.length) {
        this.selectedGrade.set(grades[0]);
      }

    } catch (err) {
      console.error(err);
      this.syllabusError.set('Unable to load topics.');
      this.syllabusLoading.set(false);
    }
  }

  /** The picked topics, for the print page's link */
  printTopics(): string {
    return this.selectedTopics().map((t) => t.id).join(',');
  }

  /** Sheets, accuracy and test progress for a topic's card */
  testStatusFor(topic: { id: string; name: string }) {
    return this.topicTests.statusFor(topic.id) ?? this.topicTests.notStartedStatus(topic.id, topic.name);
  }

  openTopicTest(topicId: string): void {
    void this.router.navigate(['/tests/topic', topicId]);
  }

  // ── Band selection ───────────────────────────────────────────────────────────
  setBrowseBy(mode: 'grade' | 'band'): void {
    this.topicSearch.set('');
    this.browseBy.set(mode);
    if (mode === 'band' && !this.selectedBand()) {
      // Start at the band of the selected grade's first topic, so the view stays in familiar territory
      const first = this.topics().find(t => t.cbseGrade === this.selectedGrade() && t.band);
      this.selectedBand.set(first?.band ?? this.allowedBands()[0] ?? null);
    }
  }

  onBandChange(band: string): void {
    this.topicSearch.set('');
    this.selectedBand.set(band);
  }

  /** "Grade 3 topics" or "Band D topics" */
  listTitle(): string {
    if (this.isSearching()) return 'Search results';
    return this.browseBy() === 'band' ? `Band ${this.selectedBand() ?? ''} topics` : `Grade ${this.gradeLabel(this.selectedGrade())} topics`;
  }

  // ── Grade selection ──────────────────────────────────────────────────────────
  onGradeChange(grade: number): void {
    // Picking a grade means "browse this grade", so drop any all-grades search.
    // Picked topics stay picked, so one sheet can mix topics from several grades.
    this.topicSearch.set('');
    this.selectedGrade.set(grade);
    this.kgYearFilter.set('all');
  }

  // ── Topic selection ──────────────────────────────────────────────────────────
  selectTopic(topic: any): void {
    // Any topics can go together, whatever their grade or band
    const current = this.selectedTopics();
    this.worksheetError.set('');

    const exists = current.some(t => t.id === topic.id);

    if (exists) {
      this.selectedTopics.set(current.filter(t => t.id !== topic.id));
    } else {
      this.selectedTopics.set([...current, topic]);
    }
  }

  isTopicSelected(topicId: string): boolean {
    return this.selectedTopics().some(t => t.id === topicId);
  }

  canGenerate = computed(() =>
    this.selectedGrade() !== null &&
    this.selectedTopics().length > 0 &&
    !this.generatingWorksheet()
  );

  // ── Generate worksheet ───────────────────────────────────────────────────────
  /** A sheet for the picked topics, or for one card's topic when its Start is tapped */
  async generatePractice(topics?: any[]): Promise<void> {

    if (this.generatingWorksheet()) return;
    if (!topics && !this.canGenerate()) return;

    const selected = topics ?? this.selectedTopics();
    // Several topics across grades: the lowest grade labels the sheet
    const grade = selected.length ? Math.min(...selected.map((t: any) => t.cbseGrade)) : null;
    const studentId = this.auth.getStoredStudentId();

    if (!studentId || grade === null || selected.length === 0) return;

    this.generatingWorksheet.set(true);
    this.worksheetError.set('');
    this.cardError.set(null);

    const topicIds = selected.map(t => t.id);

    const payload = {
      studentId,
      grade: String(grade),
      topic: topicIds,
      // Mixed when the topics span grades or levels; the grade then only labels the sheet
      level: worksheetLevel(selected),
      questionCount: this.questionCount(),
      source: 'practice' as const,
    };

    try {
      const worksheet = await firstValueFrom(this.api.createPracticeWorksheetV1(payload));

      await this.router.navigate(['/practice/worksheet'], {
        state: {
          worksheet,
          selectedGrade: grade,
          selectedTopics: selected,
          questionCount: this.questionCount(),
        },
      });

    } catch {
      const message = "We couldn't make your sheet. Check your connection and try again.";
      if (topics?.length === 1) this.cardError.set({ topicId: topics[0].id, message });
      else this.worksheetError.set(message);
    } finally {
      this.generatingWorksheet.set(false);
      this.startingTopicId.set(null);
    }
  }
  /** One topic's sheet straight away; topics picked for a mixed sheet stay picked */
  async startPractice(topic: any): Promise<void> {
    if (this.generatingWorksheet()) return;
    this.startingTopicId.set(topic.id);
    await this.generatePractice([topic]);
  }

  onTopicSearchChange(value: string): void {
    this.topicSearch.set(value);
  }

  clearSearch(): void {
    this.topicSearch.set('');
  }

  readonly isSearching = computed(() => this.topicSearch().trim().length > 0);

  gradeLabel(grade: number | null): string {
    // In Indian maths, Kindergarten is the two pre-primary years
    return grade === 0 ? (this.kgYears() ? 'K · LKG/UKG' : 'K') : String(grade ?? '');
  }

  readonly autoGrade = computed(() => {
    const selected = this.selectedTopics();

    if (selected.length > 0) {
      // If multiple topics across grades → pick the lowest grade
      return Math.min(...selected.map(t => t.cbseGrade));
    }

    return this.selectedGrade(); // fallback
  });

  /** Picked topics come from more than one grade or level, so the sheet is mixed. */
  readonly isMixed = computed(() => worksheetLevel(this.selectedTopics()) === MIXED_PRACTICE_LEVEL);

  removeSelected(topicId: string): void {
    this.selectedTopics.update((list) => list.filter((t) => t.id !== topicId));
  }

  clearSelected(): void {
    this.selectedTopics.set([]);
  }



}

export default PracticeHubComponent;
