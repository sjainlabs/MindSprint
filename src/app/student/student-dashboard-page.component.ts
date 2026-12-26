import { Component, DestroyRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { DailyChallengeService, localDate } from '../services/daily-challenge.service';
import {
  LearningPlan,
  LearningPlanError,
  LearningPlanService,
  Recommendation,
  gradeLabel,
} from '../services/learning-plan.service';
import { GradePickerComponent } from '../components/grade-picker/grade-picker.component';
import { PlanActions } from './plan-actions';
import { ParentTestService } from '../services/parent-test.service';
import { PlacementPace, PlacementService } from '../services/placement.service';
import { SkillBandInfoComponent } from '../placement/skill-band-info.component';
import { PlanViewComponent } from './plan-view.component';
import { RewardsBarComponent } from '../rewards/rewards-bar.component';
import { StoryMapComponent } from '../shared/young-learner/story-map.component';
import { RewardsService } from '../services/rewards.service';
import { TrialBannerComponent } from '../trial/trial-banner.component';
import { offerRecheck, snoozeRecheck } from '../shared/skill-recheck';
import { YoungLearnerService } from '../shared/young-learner/young-learner.service';
import { skillCheckFirst } from '../shared/utils/school-grade';

type Phase = 'loading' | 'ready' | 'grade' | 'error';

const PLAN_OPEN_KEY = 'mindsprint.plan.open';

/**
 * The learning plan: level, what to do next, the review test and progress. A parent sees the same
 * page in parent mode (?view=parent, or ?studentId=… from their dashboard) with their own notes and settings.
 */
@Component({
  selector: 'app-student-dashboard-page',
  standalone: true,
  imports: [TrialBannerComponent, RouterLink, GradePickerComponent, PlanViewComponent, RewardsBarComponent, SkillBandInfoComponent, StoryMapComponent],
  templateUrl: './student-dashboard-page.component.html',
  styleUrls: ['../tests/test-pages.css', './plan-shared.css', './student-dashboard-page.component.css'],
})
export class StudentDashboardPageComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(LearningPlanService);
  private readonly daily = inject(DailyChallengeService);
  private readonly parentTests = inject(ParentTestService);
  private readonly placement = inject(PlacementService);
  private readonly actions = inject(PlanActions);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly young = inject(YoungLearnerService);
  private readonly rewards = inject(RewardsService);
  /** Pip's space adventure (K–2): questions answered in all are the rocket's star fuel; a round is 5 questions in Kindergarten, 10 in Grades 1–2 */
  readonly storyFuel = computed(() => this.rewards.summary()?.questions.total ?? null);
  readonly storyRound = computed(() => this.young.roundSize(10));
  /** LKG children start practising: there is nothing below LKG to place them into */
  readonly skillCheckFirst = computed(() => skillCheckFirst(this.young.label()));
  /** Kindergarten to Grade 2: a play-first home with Pip and one giant Play button */
  readonly littleOne = computed(() => this.kidHome() && this.young.young());
  /** Grade 8 and up: mock exams (SAT, JEE Main) */
  readonly examAge = computed(() => this.kidHome() && (this.young.grade() ?? 0) >= 8);
  /** Grade 6 and up: maths in real life (loans, savings, graphs, data) */
  readonly realWorldAge = computed(() => this.kidHome() && (this.young.grade() ?? 0) >= 6);
  /** The child's first name, for Pip's hello */
  readonly kidName = (this.auth.signedInChild?.()?.name ?? '').trim();

  @ViewChild(PlanViewComponent) planView?: PlanViewComponent;

  readonly phase = signal<Phase>('loading');
  readonly error = signal('');
  readonly plan = signal<LearningPlan | null>(null);
  readonly gradeBusy = signal(false);
  readonly opening = signal<string | null>(null);
  /** A gentle nudge toward today's 30 minutes; never a block. */
  readonly dailyBadge = signal<{ text: string; done: boolean } | null>(null);
  /** Tests a parent wrote that are waiting; checked once per visit. */
  readonly fromParentCount = signal(0);

  /** Something waiting on the Tests page: the review test, then a parent's tests, then topic tests ready to take. */
  readonly testsBadge = computed(() => {
    const p = this.plan();
    const review = p?.reviewTest.current.status;
    if (review === 'open' || review === 'overdue') return 'Review test due';
    const fromParent = this.fromParentCount();
    if (fromParent) return `${fromParent} set for you`;
    if (!p) return '';
    const ready = new Set([...p.strengths, ...p.focusAreas].filter((t) => t.testState === 'eligible').map((t) => t.topicId));
    return ready.size ? `${ready.size} ready` : '';
  });

  readonly studentId = signal('');
  readonly parentMode = signal(false);
  /** A parent who is logged in can switch views; the kid never sees the switch. */
  /** Read once Firebase has restored any saved sign-in: right after a page refresh it is not known yet */
  readonly parentLoggedInNow = signal(this.auth.isParentLoggedIn());
  get parentLoggedIn(): boolean {
    return this.parentLoggedInNow();
  }
  /** Starting sheets and tests only makes sense for the child signed in on this device. */
  /** A teacher opened the plan from their page: the grown-up view, without the parent's pace and grade controls */
  readonly teacherView = this.route.snapshot.queryParamMap.get('view') === 'teacher';
  readonly canAct = computed(() => this.studentId() === (this.auth.getStoredStudentId() ?? ''));

  /**
   * The plan folds into one row. Parents see it open (and their choice is remembered); a child's page
   * leads with their next worksheet, so for them it starts folded every time and opens only on a tap.
   * Kept apart so a parent opening it on a shared device doesn't open it on the child's page.
   */
  private readonly parentPlanOpen = signal<boolean | null>(readPlanOpen());
  /** /student/plan: the plan on its own page (the child's home links to it instead of folding it in) */
  readonly planPage = this.route.snapshot.data?.['planPage'] === true;
  /** The child's home, with the next step, the guide and the tiles */
  readonly kidHome = computed(() => this.canAct() && !this.parentMode() && !this.planPage);
  private readonly kidPlanOpen = signal(false);
  /** Asking for the grade can't wait behind a closed panel. */
  readonly expanded = computed(() =>
    this.planPage || this.phase() === 'grade' || (this.parentMode() ? (this.parentPlanOpen() ?? true) : this.kidPlanOpen()));

  /** "Here's what you can do", opened from the "New here?" chip under the next step */
  readonly helpOpen = signal(false);

  toggleHelp(): void {
    this.helpOpen.update((open) => !open);
  }

  /** The small button on the next-step card */
  nextButtonShort(type: string): string {
    if (type === 'topic-test') return '🏁 Test';
    if (type === 'study-guide-then-practice') return '📘 Start';
    return '▶ Start';
  }

  nextButtonLabel(type: string): string {
    if (type === 'topic-test') return '🏁 Take the topic test';
    if (type === 'study-guide-then-practice') return '📘 Read the guide, then practise';
    return '▶ Start the worksheet';
  }
  readonly teaser = computed(() => {
    const p = this.plan();
    if (this.phase() === 'loading') return 'Loading…';
    if (this.phase() === 'grade') return 'Pick a grade to build the plan';
    if (!p) return "Couldn't load the plan";
    const review = p.reviewTest.current.status;
    return [
      `Grade ${gradeLabel(p.level.workingGrade)}`,
      review === 'open' ? '📅 Review test open' : review === 'overdue' ? '📅 Review test overdue' : '',
      p.nextWorksheet ? `Up next: ${p.nextWorksheet.topicName}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  });

  readonly nextGrade = computed(() => {
    const p = this.plan();
    const next = p?.nextWorksheet;
    return next ? p.recommendations.find((r) => r.topicId === next.topicId)?.grade ?? null : null;
  });
  async ngOnInit(): Promise<void> {
    void this.young.load();
    await this.auth.authReady();
    this.parentLoggedInNow.set(this.auth.isParentLoggedIn());
    const query = this.route.snapshot.queryParamMap;
    const fromQuery = query.get('studentId');
    this.studentId.set(fromQuery ?? this.auth.getStoredStudentId() ?? '');
    this.parentMode.set(this.teacherView || query.get('view') === 'parent' || (!!fromQuery && this.parentLoggedIn && !this.canAct()));
    if (!this.studentId()) {
      this.router.navigate(['/auth/access-code']);
      return;
    }
    if (this.canAct()) {
      this.loadDailyBadge(this.studentId());
      this.loadFromParent(this.studentId());
    }
    this.load();
    // Sheets, tests and the daily challenge all come back here, which reloads the plan; this also
    // catches work finished in another tab.
    document.addEventListener('visibilitychange', this.onVisible);
    window.addEventListener('online', this.onOnline);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', this.onVisible);
      window.removeEventListener('online', this.onOnline);
    });
  }

  // Back on the tab: refresh a loaded plan quietly, and try a failed load again
  private readonly onVisible = () => {
    if (document.hidden) return;
    if (this.phase() === 'ready') void this.load(true);
    else if (this.phase() === 'error') void this.load();
  };
  private readonly onOnline = () => {
    if (this.phase() === 'error') void this.load();
  };

  async load(quiet = false): Promise<void> {
    if (!quiet) this.phase.set('loading');
    this.error.set('');
    try {
      this.plan.set(await this.api.plan(this.studentId()));
      this.phase.set('ready');
    } catch (err) {
      const e = err as LearningPlanError;
      if (e.code === 'GRADE_REQUIRED') this.phase.set('grade');
      else {
        this.error.set(e.message);
        if (!this.plan()) this.phase.set('error');
      }
    }
  }

  /** Starting the review test can also say GRADE_REQUIRED: ask, then start it. */
  askGradeForReview(): void {
    this.reviewGradePending = true;
    this.phase.set('grade');
  }
  private reviewGradePending = false;

  /** GRADE_REQUIRED: save the grade so it isn't asked again, and retry with it. */
  async pickGrade(grade: string): Promise<void> {
    this.api.setGrade(this.studentId(), grade);
    // Still sent with each request if saving fails, so the plan works for this visit either way
    await this.api.saveGrade(this.studentId(), grade).catch(() => undefined);
    if (this.reviewGradePending && this.plan()) {
      this.reviewGradePending = false;
      this.phase.set('ready');
      // The card is back on screen after this change detection pass.
      setTimeout(() => this.planView?.reviewCard?.start());
      return;
    }
    this.gradeBusy.set(true);
    await this.load();
    this.gradeBusy.set(false);
  }

  /** Every 3 months: "still in Grade N?". The plan already uses that grade, so this never blocks it. */
  readonly gradeCheckDue = computed(() => {
    const check = this.plan()?.gradeCheck;
    return check?.due ? check : null;
  });
  readonly changingGrade = signal(false);
  readonly gradeLabel = gradeLabel;

  readonly paceBusy = signal(false);

  /** Set by "Maybe later", so the invitation goes away at once */
  private readonly recheckPutOff = signal(false);
  /** The optional re-check, 4 weeks after the last skill check, for the kid on their own dashboard */
  readonly showRecheck = computed(() => {
    const placement = this.plan()?.placement;
    if (!placement || placement.status !== 'done' || !this.canAct() || this.teacherView || this.recheckPutOff()) return false;
    return offerRecheck(this.studentId(), placement.completedAt);
  });

  laterRecheck(): void {
    snoozeRecheck(this.studentId());
    this.recheckPutOff.set(true);
  }

  /** Parents: move ahead to the placed grade, or stay near school and go deeper. */
  async setPace(pace: PlacementPace): Promise<void> {
    this.paceBusy.set(true);
    try {
      await this.placement.setPace(this.studentId(), pace);
      await this.load(true);
    } catch (err) {
      this.error.set((err as LearningPlanError).message);
    } finally {
      this.paceBusy.set(false);
    }
  }

  async confirmGrade(): Promise<void> {
    const check = this.gradeCheckDue();
    if (!check) return;
    this.gradeBusy.set(true);
    try {
      const saved = await this.api.saveGrade(this.studentId(), check.grade);
      this.plan.update((p) => (p ? { ...p, gradeCheck: saved } : p));
    } catch (err) {
      this.error.set((err as LearningPlanError).message);
    } finally {
      this.gradeBusy.set(false);
    }
  }

  async changeGrade(grade: string): Promise<void> {
    this.gradeBusy.set(true);
    try {
      await this.api.saveGrade(this.studentId(), grade);
      this.changingGrade.set(false);
      await this.load(true);
    } catch (err) {
      this.error.set((err as LearningPlanError).message);
    } finally {
      this.gradeBusy.set(false);
    }
  }

  togglePlan(): void {
    const open = !this.expanded();
    if (!this.parentMode()) {
      this.kidPlanOpen.set(open);
      return;
    }
    this.parentPlanOpen.set(open);
    try {
      localStorage.setItem(PLAN_OPEN_KEY, String(open));
    } catch {
      // Not remembered; it still toggles.
    }
  }

  setParentMode(on: boolean): void {
    this.parentMode.set(on);
    this.router.navigate([], { queryParams: { view: on ? 'parent' : null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  async startNext(): Promise<void> {
    const next = this.plan()?.nextWorksheet;
    if (!next || this.opening()) return;
    this.opening.set('next');
    try {
      await this.actions.open(next, this.nextGrade());
    } finally {
      this.opening.set(null);
    }
  }

  async startRecommendation(r: Recommendation): Promise<void> {
    if (this.opening() || !this.canAct()) return;
    this.opening.set(r.topicId);
    try {
      await this.actions.open(r.action, r.grade);
    } finally {
      this.opening.set(null);
    }
  }

  private async loadFromParent(studentId: string): Promise<void> {
    try {
      this.fromParentCount.set((await this.parentTests.assigned(studentId)).length);
    } catch {
      // No badge; the Tests page still lists them.
    }
  }

  private async loadDailyBadge(studentId: string): Promise<void> {
    try {
      const history = await this.daily.daily(studentId, 1);
      const goal = history.dailyGoalMinutes;
      const today = history.sessions.find((s) => s.date === localDate());
      const minutes = Math.floor(today?.activeMinutes ?? 0);
      this.dailyBadge.set(
        today?.goalReached
          ? { text: '✓ Done today', done: true }
          : { text: minutes > 0 ? `${goal - minutes} min to go` : `${goal} min today`, done: false },
      );
    } catch {
      // No badge if the server can't be reached; the button still works.
    }
  }
}

function readPlanOpen(): boolean | null {
  try {
    const saved = localStorage.getItem(PLAN_OPEN_KEY);
    return saved === null ? null : saved === 'true';
  } catch {
    return null;
  }
}
