import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {map, Observable} from 'rxjs';
import { environment } from '../../environments/environment';
import { withoutHiddenTopics } from '../constants/hidden-topics';

/** EnhancedTopic from new backend syllabus system */
export interface EnhancedTopic {
  description: string;
  difficulty: string;
  color: string;
  icon: string;
  generatorKey: string;
  groupLabel: string;
  groupKey: string;
  subtopics: Array<{
    id: string;
    name: string;
    difficulty: { min: number; max: number };
    conceptualTags: string[];
  }>;
  id: string;
  name: string;
  cbseGrade: number;
  /** The US Common Core grade, only where it clearly differs from the CBSE class */
  usGrade?: number;

  practiceLevel: string;
  progress?: number; // optional progress value
  skills: { id: string; difficultyScore: number }[];
  studyMaterial?: { type: string; title: string; url?: string }[];
  /** Proficiency band letter, e.g. "C". */
  band?: string;
  /** Optional stretch practice: olympiad, SAT/ACT or AP/Advanced, outside the learning plan */
  challenge?: 'olympiad' | 'sat-act' | 'advanced';
  /** Set only on topics one country's syllabus teaches; shared maths has none */
  curriculum?: 'india' | 'us';
  /** The kind of maths, for grouping a grade's topics: Addition, Fractions… */
  category?: string | null;
  /** Place in the teaching order (grade by grade, as the plan teaches); none for topics outside the plan */
  order?: number | null;
  /** One example question, shown under the topic's name */
  example?: TopicExample | null;
}

/** An example question for a topic; `visual` is the picture a question needs (a clock, a shape) */
export interface TopicExample {
  prompt: string;
  answer: string;
  visual?: unknown;
}

export interface EnhancedSyllabusResponse {
  topics: EnhancedTopic[];
}

@Injectable({ providedIn: 'root' })
export class PracticeConfigService {
  private readonly http = inject(HttpClient);
  // private readonly apiBase = environment.apiUrl.replace(/\/$/, '');
  private readonly apiRoot = environment.apiUrl;
  private readonly apiBase = `${this.apiRoot}`;
  /** Fetch EnhancedSyllabus with difficulty-aware topics */
  getSyllabus(): Observable<EnhancedSyllabusResponse> {
    // Use new modular syllabus topics endpoint instead of legacy /syllabus
    return this.http
      .get<EnhancedSyllabusResponse>(`${this.apiBase}/syllabus/topics`)
      .pipe(map((res) => ({ ...res, topics: withoutHiddenTopics(res.topics ?? []) })));
  }

  /** Get all topics from syllabus */
  getTopics() {
    return this.http.get<{ topics: EnhancedTopic[] }>(`${this.apiBase}/syllabus/topics`)
      .pipe(map(res => withoutHiddenTopics(res.topics ?? [])));
  }


  /** Get topics filtered by grade (topics where cbseGrade <= grade) */
  getTopicsForGrade(grade: number): Observable<EnhancedTopic[]> {
    return this.http
      .get<EnhancedTopic[]>(`${this.apiBase}/syllabus/topics?grade=${encodeURIComponent(String(grade))}`)
      .pipe(map((topics) => withoutHiddenTopics(topics ?? [])));
  }
}

