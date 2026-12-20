import type { TopicExample } from './practice-config.service';
import { Injectable, inject } from '@angular/core';
import type { PlacementSummary } from './placement.service';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AdhocTest, AdhocTestResult } from './adhoc-test.service';
import { TestApiError, toTestApiError } from './test-api-error';

/* ---------------- Types (mirror /api/learning-plan) ---------------- */

export type PlanStatus = 'not-started' | 'needs-work' | 'learning' | 'strong' | 'mastered';
export type Trend = 'improving' | 'steady' | 'slipping' | 'new';

export interface TopicStanding {
  topicId: string;
  topicName: string;
  grade: number;
  band: string;
  practiceLevel: string;
  strand: string;
  /** The kind of maths, for grouping a grade's topics: Addition, Fractions… */
  category: string;
  /** What the topic is about, in one line */
  description: string;
  /** One example question, shown under the topic's name */
  example: TopicExample | null;
  status: PlanStatus;
  /** 0–100, null before any practice. */
  score: number | null;
  evidenceCount: number;
  trend: Trend;
  slow: boolean;
  averageSecondsPerQuestion: number | null;
  targetSecondsPerQuestion: number;
  lastPractisedAt: string | null;
  daysSincePractice: number | null;
  testState: 'practising' | 'eligible' | 'locked' | 'passed' | null;
}

export interface GradeSummary {
  grade: number;
  totalTopics: number;
  mastered: number;
  strong: number;
  learning: number;
  needsWork: number;
  notStarted: number;
  /** Share of topics strong or mastered, 0–100. */
  securePercent: number;
  secure: boolean;
}

/** How the kid stands in one band; a band's topics come from several classes */
export interface BandSummary {
  band: string;
  grades: number[];
  totalTopics: number;
  mastered: number;
  strong: number;
  learning: number;
  needsWork: number;
  notStarted: number;
  /** Not started but from a class below the working grade: taken as known */
  assumed: number;
  securePercent: number;
  secure: boolean;
  weakTopics: Array<{ topicId: string; topicName: string; grade: number; score: number | null }>;
}

export interface LevelEstimate {
  profileGrade: number;
  workingGrade: number;
  workingBand: string | null;
  /** Every band up to this one is secure; null when none is (older servers leave it out) */
  secureThroughBand?: string | null;
  bands?: BandSummary[];
  grades: GradeSummary[];
  gaps: TopicStanding[];
  summary: string;
}

export type RecommendationKind = 'focus' | 'test-ready' | 'fix' | 'continue' | 'new' | 'speed' | 'review';

/** Topics a parent or teacher asked the plan to put first, with how the child is doing in each */
export interface PlanFocus {
  note: string;
  /** "your parent", or the teacher's name */
  setBy: string;
  setByRole: 'parent' | 'teacher';
  setAt: string;
  topics: Array<{ topicId: string; topicName: string; grade: number; status: PlanStatus; score: number | null }>;
}

/** A parent or teacher picks at most this many focus topics */
export const MAX_FOCUS_TOPICS = 8;

export type ProposalStatus = 'open' | 'changes-requested' | 'accepted' | 'declined';
export type ProposalAction = 'accept' | 'comment' | 'decline';

/** A suggested plan update from the bi-weekly analysis, for the parent and teachers to review */
export interface PlanProposal {
  id: string;
  studentId: string;
  createdAt: string;
  from: string | null;
  to: string | null;
  report: string;
  findings: string[];
  proposedFocus: { topicIds: string[]; note: string };
  materialChanges: string[];
  status: ProposalStatus;
  feedback: Array<{ role: 'parent' | 'teacher'; name: string; action: ProposalAction; comment: string; at: string; replyBy?: string }>;
  /** A revision answers the comments on the proposal it replaced */
  revises: string | null;
  reply: string;
  updatedAt: string;
}
export type PlanActionType = 'topic-test' | 'practice-sheet' | 'study-guide-then-practice';

export interface PlanAction {
  type: PlanActionType;
  topicId: string;
  level: string;
}

export interface Recommendation {
  rank: number;
  kind: RecommendationKind;
  topicId: string;
  topicName: string;
  grade: number;
  band: string;
  practiceLevel: string;
  strand: string;
  status: PlanStatus;
  score: number | null;
  reason: string;
  action: PlanAction;
}

export interface NextWorksheet extends PlanAction {
  topicName: string;
  label: string;
  reason: string;
}

export interface StrandSummary {
  strand: string;
  topicsPractised: number;
  averageScore: number;
  strongOrMastered: number;
  needsWork: number;
}

export interface ActivityWindow {
  from: string;
  to: string;
  sheets: number;
  topics: number;
  averageAccuracy: number | null;
}

export type ReviewStatus = 'upcoming' | 'open' | 'overdue';

export interface ReviewTopic {
  topicId: string;
  topicName: string;
  grade: number | null;
  status: PlanStatus;
  score: number | null;
  /** Below 70% in the last review test, so tested again */
  carriedOver?: boolean;
}

export interface ReviewSchedule {
  cadenceDays: number;
  weekday: number;
  weekdayName: string;
  current: {
    cycle: number;
    windowStart: string;
    dueDate: string;
    opensOn: string;
    closesOn: string;
    daysUntil: number;
    status: ReviewStatus;
    canStart: boolean;
    topics: ReviewTopic[];
    questionCount: number;
    reviseFirst: ReviewTopic[];
    reminder: { stage: string; kid: string; parent: string };
    inProgressTestId: string | null;
  };
  upcoming: string[];
  history: Array<{
    cycle: number;
    dueDate: string;
    status: 'completed' | 'missed';
    accuracy: number | null;
    submittedAt: string | null;
  }>;
}

export interface LearningPlan {
  studentId: string;
  generatedAt: string;
  level: LevelEstimate;
  nextWorksheet: NextWorksheet | null;
  recommendations: Recommendation[];
  strengths: TopicStanding[];
  focusAreas: TopicStanding[];
  strands: StrandSummary[];
  activity: { last7Days: ActivityWindow; previous7Days: ActivityWindow; accuracyChange: number | null };
  tips: string[];
  reviewTest: ReviewSchedule;
  /** The grade the plan was built for; `due` every 3 months to ask "still in this grade?". */
  gradeCheck?: GradeCheck;
  /** The last placement check, or null before one is done. */
  placement?: PlacementSummary | null;
  /** Topics a parent or teacher put first, or null */
  focus?: PlanFocus | null;
}

export interface GradeCheck {
  grade: number;
  confirmedAt: string | null;
  due: boolean;
}

export interface ReviewTest extends AdhocTest {
  cycle: number;
  dueDate: string;
}

export interface ReviewTestResult extends AdhocTestResult {
  cycle: number;
  nextReviewDate: string;
}

export type LearningPlanErrorCode = 'GRADE_REQUIRED' | 'NOT_OPEN' | 'NO_TOPICS' | 'NOT_FOUND' | 'ALREADY_SUBMITTED' | 'INVALID_REQUEST';
export { TestApiError as LearningPlanError };

export const KIND_LABELS: Record<RecommendationKind, string> = {
  focus: '🎯 Focus',
  fix: 'Fix',
  continue: 'Keep going',
  new: 'New',
  'test-ready': 'Test ready',
  speed: 'Speed',
  review: 'Refresher',
};

export const STATUS_LABELS: Record<PlanStatus, string> = {
  mastered: 'Mastered',
  strong: 'Strong',
  learning: 'Learning',
  'needs-work': 'Needs work',
  'not-started': 'Not started',
};

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function gradeLabel(grade: number | null | undefined): string {
  return grade === 0 ? 'K' : String(grade ?? '');
}

/** "Grade 3 · Band C" */
export function gradeBand(grade: number | null | undefined, band?: string | null): string {
  return `Grade ${gradeLabel(grade)}${band ? ` · Band ${band}` : ''}`;
}

/** A YYYY-MM-DD day shown as "Sat 15 Nov", without timezone drift. */
export function shortDate(day: string, withYear = false): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

@Injectable({ providedIn: 'root' })
export class LearningPlanService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiUrl}/learning-plan`;
  /** The grade picked after a GRADE_REQUIRED, also sent along until the backend has it saved. */
  private readonly grades = new Map<string, string>();

  plan(studentId: string): Promise<LearningPlan> {
    return this.call(this.http.get<LearningPlan>(`${this.apiBase}/${encodeURIComponent(studentId)}`, { params: this.gradeParam(studentId) }));
  }

  topics(studentId: string): Promise<TopicStanding[]> {
    return this.call(
      this.http.get<{ topics: TopicStanding[] }>(`${this.apiBase}/${encodeURIComponent(studentId)}/topics`, { params: this.gradeParam(studentId) }),
    ).then((r) => r.topics);
  }

  saveWeekday(studentId: string, reviewWeekday: number): Promise<unknown> {
    return this.call(this.http.put(`${this.apiBase}/${encodeURIComponent(studentId)}/settings`, { reviewWeekday }));
  }

  generateReview(studentId: string): Promise<ReviewTest> {
    const grade = this.grades.get(studentId);
    return this.call(this.http.post<ReviewTest>(`${this.apiBase}/review-test/generate`, { studentId, ...(grade ? { grade } : {}) }));
  }

  submitReview(payload: { studentId: string; testId: string; answers: Record<string, string>; startedAt?: string }): Promise<ReviewTestResult> {
    return this.call(this.http.post<ReviewTestResult>(`${this.apiBase}/review-test/submit`, payload));
  }

  /** Parent or teacher: suggested plan updates from the bi-weekly analysis, newest first */
  async proposals(studentId: string): Promise<PlanProposal[]> {
    return (await this.call(this.http.get<{ proposals: PlanProposal[] }>(`${this.apiBase}/${encodeURIComponent(studentId)}/proposals`))).proposals;
  }

  /** Parent or teacher: accept (applies the focus), comment (asks for changes) or decline */
  async respondToProposal(studentId: string, proposalId: string, action: ProposalAction, comment = ''): Promise<PlanProposal> {
    const url = `${this.apiBase}/${encodeURIComponent(studentId)}/proposals/${encodeURIComponent(proposalId)}`;
    return (await this.call(this.http.post<{ proposal: PlanProposal }>(url, { action, comment }))).proposal;
  }

  /** A parent or linked teacher sets the topics the plan puts first (their sign-in is sent with the call); [] clears it */
  async setFocus(studentId: string, topicIds: string[], note: string): Promise<void> {
    await this.call(this.http.put(`${this.apiBase}/${encodeURIComponent(studentId)}/focus`, { topicIds, note }));
  }

  /**
   * The review-test calendar link. The browser opens it without the app's headers, so it carries its
   * own token, which opens only the calendar.
   */
  async calendarUrl(studentId: string): Promise<string> {
    const { path } = await this.call(this.http.get<{ path: string }>(`${this.apiBase}/${encodeURIComponent(studentId)}/calendar-link`));
    return `${environment.apiUrl.replace(/\/api\/?$/, '')}${path}`;
  }

  setGrade(studentId: string, grade: string): void {
    this.grades.set(studentId, grade);
  }

  /** Saves the grade on the student, so the plan stops asking; also how "yes, still this grade" is recorded. */
  saveGrade(studentId: string, grade: string | number): Promise<GradeCheck> {
    return this.call(this.http.put<GradeCheck>(`${this.apiBase}/${encodeURIComponent(studentId)}/grade`, { grade: String(grade) }));
  }

  private gradeParam(studentId: string): Record<string, string> {
    const grade = this.grades.get(studentId);
    return grade ? { grade } : {};
  }

  private async call<T>(request: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (err) {
      throw toTestApiError<LearningPlanErrorCode>(err);
    }
  }
}
