import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { TestApiError, toTestApiError } from './test-api-error';

/* ---------------- Types (mirror /api/tests/adhoc) ---------------- */

export interface AdhocTestTopic {
  topicId: string;
  topicName: string;
  practiceLevel: string;
  cbseGrade: number;
  questionCount: number;
}

export interface AdhocTestQuestion {
  id: string;
  prompt: string;
  type: 'short_text';
  placeholder: string;
  topicId: string;
  layout: 'horizontal' | 'vertical';
  metadata: Record<string, unknown>;
}

export interface AdhocTest {
  testId: string;
  /** Set on tests a parent wrote: their title, and no topics. */
  title?: string;
  fromParent?: boolean;
  /** Set on a whole-grade test, where the topics were picked across those grades */
  grades?: number[];
  topics: AdhocTestTopic[];
  questionCount: number;
  questions: AdhocTestQuestion[];
  generatedAt: string;
}

export interface AdhocTopicScore {
  topicId: string;
  topicName: string;
  score: number;
  total: number;
  accuracy: number;
}

export interface AdhocTestResult {
  testId: string;
  score: number;
  total: number;
  accuracy: number;
  byTopic: AdhocTopicScore[];
  results: Array<{
    questionId: string;
    topicId: string;
    prompt: string;
    correct: boolean;
    expectedAnswer: string;
    submittedAnswer: string;
    /** The question's picture, when it has one */
    visual?: unknown;
    /** How to work it out, for a wrong answer */
    steps?: string[];
  }>;
  submittedAt: string;
}

export type AdhocTestErrorCode = 'INVALID_REQUEST' | 'NOT_FOUND' | 'ALREADY_SUBMITTED' | 'FORBIDDEN';
export type AdhocTestError = TestApiError<AdhocTestErrorCode>;

/** What the student picked in the builder; reused for "Retake" and to pre-fill the next build. */
export interface AdhocSelection {
  topicIds: string[];
  /** A whole-grade test instead of picked topics: the server picks topics across these grades */
  grades?: number[];
  questionCount: number;
}

/** A generated-but-unsubmitted test, kept in localStorage so a refresh resumes it. */
export interface ActiveAdhocTest {
  studentId: string;
  test: AdhocTest;
  selection: AdhocSelection;
  answers: Record<string, string>;
  startedAt: string;
  currentIndex: number;
  /** Set for a 3-weekly review test, which is graded through /api/learning-plan. */
  review?: { cycle: number; dueDate: string };
}

/** Custom, review and parent-written tests are saved separately, so starting one never loses another. */
export type ActiveTestSlot = 'adhoc' | 'review' | 'parent';

export const ADHOC_MAX_TOPICS = 10;
export const ADHOC_MAX_QUESTIONS = 50;
export const ADHOC_MAX_PER_TOPIC = 25;
export const ADHOC_DEFAULT_QUESTIONS = 20;
/** A whole-grade test needs enough questions to reach a few areas of maths */
export const ADHOC_MIN_GRADE_QUESTIONS = 5;

const ACTIVE_KEY = 'mindsprint.adhocTest.active';
const SELECTION_KEY = 'mindsprint.adhocTest.lastSelection';

@Injectable({ providedIn: 'root' })
export class AdhocTestService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiUrl}/tests/adhoc`;

  /** Allowed question counts for a number of topics: one per topic up to 50, at most 25 per topic. */
  questionRange(topicCount: number): { min: number; max: number } {
    const n = Math.max(1, topicCount);
    return { min: n, max: Math.min(ADHOC_MAX_QUESTIONS, n * ADHOC_MAX_PER_TOPIC) };
  }

  async generate(studentId: string, selection: AdhocSelection): Promise<AdhocTest> {
    try {
      return await firstValueFrom(
        this.http.post<AdhocTest>(`${this.apiBase}/generate`, {
          studentId,
          ...(selection.grades?.length ? { grades: selection.grades } : { topicIds: selection.topicIds }),
          questionCount: selection.questionCount,
        }),
      );
    } catch (err) {
      throw toTestApiError<AdhocTestErrorCode>(err);
    }
  }

  async submit(payload: {
    testId: string;
    studentId: string;
    answers: Record<string, string>;
    startedAt?: string;
  }): Promise<AdhocTestResult> {
    try {
      return await firstValueFrom(this.http.post<AdhocTestResult>(`${this.apiBase}/submit`, payload));
    } catch (err) {
      throw toTestApiError<AdhocTestErrorCode>(err);
    }
  }

  /* ---------------- Active test persistence ---------------- */

  loadActive(studentId: string, slot: ActiveTestSlot = 'adhoc'): ActiveAdhocTest | null {
    const parsed = this.read<ActiveAdhocTest>(this.activeKey(studentId, slot));
    return parsed?.studentId === studentId && parsed.test?.testId ? parsed : null;
  }

  saveActive(active: ActiveAdhocTest, slot: ActiveTestSlot = 'adhoc'): void {
    this.write(this.activeKey(active.studentId, slot), active);
  }

  clearActive(studentId: string, slot: ActiveTestSlot = 'adhoc'): void {
    this.remove(this.activeKey(studentId, slot));
  }

  private activeKey(studentId: string, slot: ActiveTestSlot): string {
    return slot === 'adhoc' ? `${ACTIVE_KEY}.${studentId}` : `${ACTIVE_KEY}.${slot}.${studentId}`;
  }

  /* ---------------- Last selection ---------------- */

  loadLastSelection(studentId: string): AdhocSelection | null {
    const parsed = this.read<AdhocSelection>(`${SELECTION_KEY}.${studentId}`);
    const hasTopics = Array.isArray(parsed?.topicIds) && parsed.topicIds.length > 0;
    const hasGrades = Array.isArray(parsed?.grades) && parsed.grades.length > 0;
    return parsed && (hasTopics || hasGrades) ? { ...parsed, topicIds: parsed.topicIds ?? [] } : null;
  }

  saveLastSelection(studentId: string, selection: AdhocSelection): void {
    this.write(`${SELECTION_KEY}.${studentId}`, selection);
  }

  private read<T>(key: string): T | null {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: unknown): void {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or blocked: the test still works, it just won't survive a refresh.
    }
  }

  private remove(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}
