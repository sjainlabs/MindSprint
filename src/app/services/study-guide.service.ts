import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, concat, EMPTY, firstValueFrom, from, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import type { MathBrainLink } from './math-brain.service';
import { AuthService } from './auth.service';
import { PracticeTopicCatalogService } from './practice-topic-catalog.service';
import type { QuestionVisual } from '../shared/components/question-visual.component';

/* ---------------- Types (mirror /api/study-guides) ---------------- */

export interface StudyMethod {
  title: string;
  summary: string;
  steps: Array<{ name: string; detail: string }>;
}

export interface StudyGuide {
  id: string;
  title: string;
  topicIds: string[];
  forKids: string;
  forParents: string;
  keyIdeas: string[];
  tricks: Array<{ name: string; how: string; example: string }>;
  workedExamples: Array<{ question: string; steps: string[]; answer: string; visual?: QuestionVisual | QuestionVisual[] }>;
  // expr / verify also come back but are for backend tests only.
  sampleQuestions: Array<{ question: string; answer: string; hint: string; visual?: QuestionVisual | QuestionVisual[] }>;
  commonMistakes: string[];
  practiceTogether: string[];
  /** Harder methods children meet in later classes, shown in a closed section after the guide */
  laterClasses?: StudyGuideLater;
  /** "Practise with Math Brain" links (tables, squares, abacus…). */
  mathBrain?: MathBrainLink[];
  /** Opened from one part of a guide shared by several (Square Roots 2): what that part is about */
  part?: { title: string; focus: string };
  /** Smart Tricks (Vedic, Japanese, Singapore…) that go with this guide; missing from older servers */
  smartTricks?: Array<{ id: string; name: string; flag: string; originLabel: string; summary: string; fromGrade: number }>;
  /** Short videos that explain the same idea */
  videos?: Array<{ title: string; channel: string; url: string; note: string }>;
}

export interface StudyGuideLater {
  title: string;
  summary: string;
  keyIdeas?: string[];
  tricks?: Array<{ name: string; how: string; example: string }>;
  workedExamples?: Array<{ question: string; steps: string[]; answer: string; visual?: QuestionVisual | QuestionVisual[] }>;
  sampleQuestions?: Array<{ question: string; answer: string; hint: string; visual?: QuestionVisual | QuestionVisual[] }>;
  commonMistakes?: string[];
  practiceTogether?: string[];
}

export interface TopicStudyGuideResponse {
  topic: { topicId: string; name: string; grade: number; level: string };
  guide: StudyGuide & { method: StudyMethod };
}

export interface StudyGuideIndexResponse {
  method: StudyMethod;
  /** summary: the guide's opening sentence; keywords: its key ideas and trick names, for searching */
  guides: Array<{ id: string; title: string; topicIds: string[]; summary?: string; keywords?: string[] }>;
}

export class StudyGuideError extends Error {
  constructor(
    readonly code: 'NOT_FOUND' | 'NETWORK' | 'UNKNOWN',
    message: string,
  ) {
    super(message);
  }
}

/** Per-topic reading state, kept on this device only. */
export interface StudyGuideProgress {
  lastSection?: string;
  tryIt?: {
    index: number;
    inputs: Record<number, string>;
    outcomes: Record<number, 'correct' | 'got-it' | 'not-yet'>;
  };
}

/** Guides change rarely: serve from cache for a day, then show the cached copy while refetching. */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
// Bump the version when cached guide or topic data must be discarded (v2: corrected grades and bands;
// v4: guides follow each child's school maths and currency, so they are cached per child and syllabus).
const CACHE_PREFIX = 'mindsprint.studyGuide.cache.v4';
const PROGRESS_PREFIX = 'mindsprint.studyGuide.progress';
const PREF_PREFIX = 'mindsprint.studyGuide.pref';

interface CacheEntry<T> {
  savedAt: number;
  data: T;
}

@Injectable({ providedIn: 'root' })
export class StudyGuideService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(PracticeTopicCatalogService);
  private readonly apiBase = `${environment.apiUrl}/study-guides`;
  private readonly memory = new Map<string, CacheEntry<unknown>>();

  /**
   * Emits the cached guide straight away if there is one, then (only if the cache is older than a day
   * or missing) the fresh copy from the server. A failed refresh is ignored when a cached copy was shown.
   */
  topicGuide(topicId: string): Observable<TopicStudyGuideResponse> {
    return this.withKey(`topic.${topicId.toLowerCase()}`, (key) =>
      this.cached(key, () =>
        this.forChild((params) => this.http.get<TopicStudyGuideResponse>(`${this.apiBase}/topic/${encodeURIComponent(topicId)}`, { params })),
      ),
    );
  }

  /** The guides for the child's school maths (India, US or both), or every guide when no child is active */
  index(): Observable<StudyGuideIndexResponse> {
    return this.withKey('index', (key) =>
      this.cached(key, () => this.forChild((params) => this.http.get<StudyGuideIndexResponse>(this.apiBase, { params }))),
    );
  }

  /** Force a network fetch, e.g. for "Try again". */
  async refreshTopicGuide(topicId: string): Promise<TopicStudyGuideResponse> {
    this.forget(await this.key(`topic.${topicId.toLowerCase()}`));
    return firstValueFrom(this.topicGuide(topicId));
  }

  /** Cache a guide that arrived another way (e.g. from the Daily Challenge pause call), so it opens instantly. */
  seedTopicGuide(topicId: string, data: TopicStudyGuideResponse): void {
    void this.key(`topic.${topicId.toLowerCase()}`).then((key) => this.store(key, data));
  }

  /**
   * Guides come in the active child's syllabus and currency, so each child keeps their own copies, and
   * a new copy is fetched when a parent changes the child's syllabus.
   */
  private async key(name: string): Promise<string> {
    const studentId = this.auth.getStoredStudentId();
    if (!studentId) return name;
    const curricula = await this.catalog.curriculaFor(studentId);
    return `${studentId}.${curricula.length ? curricula.join('+') : 'all'}.${name}`;
  }

  private withKey<T>(name: string, run: (key: string) => Observable<T>): Observable<T> {
    return from(this.key(name)).pipe(switchMap(run));
  }

  /**
   * Asks for the active child's version. Guides are public, so if this device can't speak for that
   * child any more (signed out, an old id left behind), the general version is shown instead of an error.
   */
  private forChild<T>(get: (params: Record<string, string>) => Observable<T>): Observable<T> {
    const studentId = this.auth.getStoredStudentId();
    if (!studentId) return get({});
    return get({ studentId }).pipe(
      catchError((err) =>
        err instanceof HttpErrorResponse && (err.status === 401 || err.status === 403) ? get({}) : throwError(() => err),
      ),
    );
  }

  /* ---------------- Progress & preferences (localStorage) ---------------- */

  loadProgress(topicId: string): StudyGuideProgress {
    return this.read<StudyGuideProgress>(`${PROGRESS_PREFIX}.${topicId.toLowerCase()}`) ?? {};
  }

  saveProgress(topicId: string, progress: StudyGuideProgress): void {
    this.write(`${PROGRESS_PREFIX}.${topicId.toLowerCase()}`, progress);
  }

  getPref(name: 'parentOpen' | 'methodHidden'): boolean {
    return this.read<boolean>(`${PREF_PREFIX}.${name}`) === true;
  }

  setPref(name: 'parentOpen' | 'methodHidden', value: boolean): void {
    this.write(`${PREF_PREFIX}.${name}`, value);
  }

  /* ---------------- Cache helpers ---------------- */

  private cached<T>(key: string, fetch: () => Observable<T>): Observable<T> {
    const entry =
      (this.memory.get(key) as CacheEntry<T> | undefined) ?? this.read<CacheEntry<T>>(`${CACHE_PREFIX}.${key}`);
    const fresh$ = fetch().pipe(
      tap((data) => this.store(key, data)),
      catchError((err) => throwError(() => this.toError(err))),
    );

    if (!entry) return fresh$;
    if (Date.now() - entry.savedAt < CACHE_TTL_MS) return of(entry.data);

    // Stale: show the cached copy now, refresh quietly.
    return concat(of(entry.data), fresh$.pipe(catchError(() => EMPTY)));
  }

  private store<T>(key: string, data: T): void {
    const entry: CacheEntry<T> = { savedAt: Date.now(), data };
    this.memory.set(key, entry);
    this.write(`${CACHE_PREFIX}.${key}`, entry);
  }

  private forget(key: string): void {
    this.memory.delete(key);
    try {
      window.localStorage.removeItem(`${CACHE_PREFIX}.${key}`);
    } catch {
      // ignore
    }
  }

  private toError(err: unknown): StudyGuideError {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 404 || err.error?.error?.code === 'NOT_FOUND') {
        return new StudyGuideError('NOT_FOUND', "There isn't a study guide for this topic yet.");
      }
      if (err.status === 0) {
        return new StudyGuideError('NETWORK', "We couldn't reach MindSprint-Math. Check your internet and try again.");
      }
    }
    return new StudyGuideError('UNKNOWN', 'Something went wrong while loading the guide.');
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
      // Storage full or blocked: everything still works for this visit.
    }
  }
}
