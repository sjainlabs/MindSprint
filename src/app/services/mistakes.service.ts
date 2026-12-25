import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

/** Mirrors /api/mistakes */
export interface Mistake {
  id: string;
  prompt: string;
  yourAnswer: string;
  expectedAnswer: string;
  steps: string[];
  topicId: string | null;
  topicName: string;
  kind: string;
  at: string;
}

export interface Notebook {
  open: Mistake[];
  fixed: number;
  topics: Array<{ topicId: string | null; topicName: string; count: number }>;
  session: string[];
}

export interface RedoResult {
  correct: boolean;
  expectedAnswer: string;
  steps: string[];
}

/** The mistake notebook: wrong answers kept until a redo gets them right */
@Injectable({ providedIn: 'root' })
export class MistakesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/mistakes`;

  notebook(studentId: string): Promise<Notebook> {
    return firstValueFrom(this.http.get<Notebook>(`${this.base}/${encodeURIComponent(studentId)}`));
  }

  redo(studentId: string, id: string, answer: string): Promise<RedoResult> {
    return firstValueFrom(this.http.post<RedoResult>(`${this.base}/${encodeURIComponent(studentId)}/redo`, { id, answer }));
  }
}
