import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export type Exam = 'SAT' | 'ACT' | 'JEE';

/** Mirrors /api/tricks */
export interface TrickSummary {
  id: string;
  name: string;
  origin: string;
  originLabel: string;
  flag: string;
  fromGrade: number;
  exams: Exam[];
  summary: string;
}

export interface TrickVideo {
  title: string;
  channel: string;
  url: string;
  language?: 'Hindi';
}

export interface DrillQuestion {
  prompt: string;
  answer: string;
  choices?: string[];
  steps: string[];
}

export interface TrickDetail extends TrickSummary {
  originNote?: string;
  rule: string;
  why: string;
  whenNot: string;
  /** A look-alike shortcut that only works for a few numbers */
  funFact?: string;
  example: { question: string; steps: string[]; answer: string };
  guides: string[];
  /** Checked, real videos that teach it */
  videos?: TrickVideo[];
  drill: DrillQuestion[];
}

/** Smart Tricks: quick methods from around the world, with a short drill each */
@Injectable({ providedIn: 'root' })
export class TricksService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/tricks`;

  async list(): Promise<TrickSummary[]> {
    return (await this.listWithVideos()).tricks;
  }

  /** Every trick, and videos about Vedic maths in general */
  listWithVideos(): Promise<{ tricks: TrickSummary[]; videos?: TrickVideo[] }> {
    return firstValueFrom(this.http.get<{ tricks: TrickSummary[]; videos?: TrickVideo[] }>(this.base));
  }

  /** A trick with a fresh five-question drill */
  get(id: string): Promise<TrickDetail> {
    return firstValueFrom(this.http.get<TrickDetail>(`${this.base}/${encodeURIComponent(id)}`));
  }
}

/** Answers match ignoring spaces, commas in numbers, letter case and the kind of minus sign: "1,200" = "1200", "−5" = "-5" */
export const sameAnswer = (given: string, expected: string): boolean => {
  const clean = (value: string) => value.trim().toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/(\d),(?=\d{3})/g, '$1');
  return clean(given) !== '' && clean(given) === clean(expected);
};

/** "Grade 6 / Class 6", so the same words work in the US and India */
export const gradeText = (grade: number): string => `Grade ${grade} · Class ${grade}`;
