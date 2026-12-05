import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { SpeechSupportService } from '../speech-support.service';

/** Kindergarten can't read yet; Grades 1–2 are still learning to */
export type YoungStage = 'pre-reader' | 'early-reader';

const AUTO_READ_KEY = 'mindsprint.readQuestionsAloud';

/** Kindergarten rounds are short: a 4–5 year old's attention lasts about 5 questions */
export const KINDERGARTEN_ROUND = 5;

export const stageForGrade = (grade: number | null | undefined): YoungStage | null =>
  grade === 0 ? 'pre-reader' : grade === 1 || grade === 2 ? 'early-reader' : null;

/**
 * Whether the active child is young enough for questions read aloud (Kindergarten to Grade 2) and,
 * in Kindergarten, big tap-to-answer buttons. Looks the grade up once per child.
 */
@Injectable({ providedIn: 'root' })
export class YoungLearnerService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly speech = inject(SpeechSupportService);
  private readonly grades = new Map<string, Promise<{ grade: number | null; label: string | null; speech?: unknown }>>();

  readonly grade = signal<number | null>(null);
  /** The grade as the parent wrote it: LKG, UKG, K, 4… */
  readonly label = signal<string | null>(null);
  readonly stage = computed(() => stageForGrade(this.grade()));
  readonly young = computed(() => this.stage() !== null);
  readonly preReader = computed(() => this.stage() === 'pre-reader');
  /** Read each new question out loud straight away (on by default; a parent can turn it off) */
  readonly autoRead = signal(readAutoRead());

  /** Call when a question page opens */
  async load(): Promise<void> {
    const studentId = this.auth.getStoredStudentId();
    if (!studentId) {
      this.grade.set(null);
      this.label.set(null);
      return;
    }
    let pending = this.grades.get(studentId);
    if (!pending) {
      // The child's speaking help comes with it
      pending = firstValueFrom(this.http.get<{ grade: number | null; label?: string | null; speech?: unknown }>(`${environment.apiUrl}/students/${encodeURIComponent(studentId)}/grade`))
        .then((response) => ({ grade: typeof response.grade === 'number' ? response.grade : null, label: response.label ?? null, speech: response.speech }))
        .catch(() => {
          this.grades.delete(studentId);
          return { grade: null, label: null };
        });
      this.grades.set(studentId, pending);
    }
    const found = await pending;
    if (this.auth.getStoredStudentId() === studentId) {
      this.grade.set(found.grade);
      this.label.set(found.label);
      if (found.speech !== undefined) this.speech.apply(studentId, found.speech);
    }
  }

  /** Questions in a worksheet: 5 in Kindergarten, otherwise the usual number */
  roundSize(usual: number): number {
    return this.preReader() ? Math.min(usual, KINDERGARTEN_ROUND) : usual;
  }

  /** After a parent changes the child's grade */
  forget(studentId: string): void {
    this.grades.delete(studentId);
  }

  setAutoRead(on: boolean): void {
    this.autoRead.set(on);
    try {
      localStorage.setItem(AUTO_READ_KEY, on ? '1' : '0');
    } catch {
      // Not saved; it still applies for this visit
    }
  }
}

function readAutoRead(): boolean {
  try {
    return localStorage.getItem(AUTO_READ_KEY) !== '0';
  } catch {
    return true;
  }
}
