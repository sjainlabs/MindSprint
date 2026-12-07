import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { toTestApiError } from './test-api-error';

/* ---------------- Types (mirror /api/feedback and /api/admin/feedback) ---------------- */

export type FeedbackKind = 'problem' | 'idea' | 'content';
export type FeedbackStatus = 'new' | 'planned' | 'fixed' | 'wont-fix';

export interface FeedbackItem {
  id: string;
  /** Short reference to quote, e.g. FB-7K2Q9D */
  ref: string;
  kind: FeedbackKind;
  message: string;
  pasted: string;
  page: string;
  grade: string;
  status: FeedbackStatus;
  release: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminFeedbackItem extends FeedbackItem {
  reporterId: string;
  email: string;
  name: string;
  studentId: string;
  device: string;
  appVersion: string;
}

export interface FeedbackSummary {
  total: number;
  byStatus: Record<FeedbackStatus, number>;
  byKind: Record<FeedbackKind, number>;
}

export interface FeedbackInput {
  kind: FeedbackKind;
  message: string;
  pasted?: string;
  page?: string;
  studentId?: string;
  device?: string;
}

export const MAX_FEEDBACK_MESSAGE = 4000;
export const MAX_FEEDBACK_PASTED = 10000;

export const FEEDBACK_KIND_LABEL: Record<FeedbackKind, string> = { problem: 'Something is not working', idea: 'An idea', content: 'A mistake in a question or answer' };
export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = { new: 'Received', planned: 'Planned', fixed: 'Fixed', 'wont-fix': 'Not planned' };

/** A short, non-identifying device label: browser, platform and screen size */
export function describeDevice(): string {
  if (typeof navigator === 'undefined') return '';
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const platform = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Other';
  const size = typeof window !== 'undefined' ? ` ${window.innerWidth}×${window.innerHeight}` : '';
  return `${platform} ${browser}${size}`;
}

/** Problems, ideas and content mistakes a parent reports; the admin triages them. The ID token comes from the interceptor. */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/feedback`;
  private readonly admin = `${environment.apiUrl}/admin/feedback`;

  send(input: FeedbackInput): Promise<FeedbackItem> {
    return call(this.http.post<{ item: FeedbackItem }>(this.base, input)).then((r) => r.item);
  }

  mine(): Promise<FeedbackItem[]> {
    return call(this.http.get<{ items: FeedbackItem[] }>(`${this.base}/mine`)).then((r) => r.items ?? []);
  }

  /** Admins only */
  all(): Promise<{ summary: FeedbackSummary; items: AdminFeedbackItem[] }> {
    return call(this.http.get<{ summary: FeedbackSummary; items: AdminFeedbackItem[] }>(this.admin));
  }

  /** Admins only */
  update(id: string, change: { status?: FeedbackStatus; release?: string; adminNote?: string }): Promise<AdminFeedbackItem> {
    return call(this.http.patch<{ item: AdminFeedbackItem }>(`${this.admin}/${encodeURIComponent(id)}`, change)).then((r) => r.item);
  }

  /** Admins only: the open reports as Markdown, families not named */
  fixList(statuses: FeedbackStatus[] = ['new', 'planned']): Promise<string> {
    return call(this.http.get<{ markdown: string }>(`${this.admin}/fix-list`, { params: { status: statuses.join(',') } })).then((r) => r.markdown);
  }
}

async function call<T>(request: Observable<T>): Promise<T> {
  try {
    return await firstValueFrom(request);
  } catch (err) {
    throw toTestApiError(err);
  }
}
