import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import type { PracticeWorksheetQuestion } from './learning-api.service';

/** Mirrors /api/exams */
export interface ExamInfo {
  id: string;
  name: string;
  flag: string;
  forWho: string;
  minutes: number;
  questions: number;
  formatNote: string;
  scoringNote: string;
  sections: string[];
}

export type ExamQuestion = PracticeWorksheetQuestion & { topicId: string; section: string };

export interface StartedExam {
  exam: ExamInfo;
  test: { testId: string; questions: ExamQuestion[]; generatedAt: string };
}

export interface ExamResult {
  result: {
    testId: string;
    score: number;
    total: number;
    results: Array<{ questionId: string; topicId: string; prompt: string; correct: boolean; expectedAnswer: string; submittedAnswer: string; steps?: string[] }>;
  };
  exam: {
    right: number;
    wrong: number;
    blank: number;
    total: number;
    score: { value: number; outOf: number; label: string; estimate: boolean };
    sections: Array<{ name: string; right: number; total: number }>;
    weakTopics: Array<{ topicId: string; topicName: string; lost: number; total: number }>;
    scoringNote: string;
  };
}

@Injectable({ providedIn: 'root' })
export class ExamsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/exams`;

  async list(): Promise<ExamInfo[]> {
    return (await firstValueFrom(this.http.get<{ exams: ExamInfo[] }>(this.base))).exams;
  }

  start(studentId: string, exam: string): Promise<StartedExam> {
    return firstValueFrom(this.http.post<StartedExam>(`${this.base}/${encodeURIComponent(studentId)}/start`, { exam }));
  }

  submit(studentId: string, exam: string, testId: string, answers: Record<string, string>, startedAt: string): Promise<ExamResult> {
    return firstValueFrom(this.http.post<ExamResult>(`${this.base}/${encodeURIComponent(studentId)}/submit`, { exam, testId, answers, startedAt }));
  }
}

/** "62:05" from seconds */
export const clock = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
