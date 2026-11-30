import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { TestApiError, toTestApiError } from './test-api-error';

/* ---------------- Types (mirror /api/report-shares) ---------------- */

export type ShareLabel = 'grandparent' | 'family' | 'school-teacher' | 'tutor' | 'other';
export type ShareExpiry = 'none' | '1-month' | '3-months' | 'school-year';

export const SHARE_LABELS: Array<{ value: ShareLabel; text: string }> = [
  { value: 'grandparent', text: 'Grandparent' },
  { value: 'family', text: 'Family' },
  { value: 'school-teacher', text: 'School teacher' },
  { value: 'tutor', text: 'Tutor' },
  { value: 'other', text: 'Other' },
];

export const SHARE_EXPIRIES: Array<{ value: ShareExpiry; text: string }> = [
  { value: 'none', text: 'Until I remove them' },
  { value: '1-month', text: '1 month' },
  { value: '3-months', text: '3 months' },
  { value: 'school-year', text: 'End of school year (31 March)' },
];

export interface ReportShare {
  shareId: string;
  studentId: string;
  email: string;
  label: ShareLabel;
  /** May open each worksheet and test to see the questions and answers */
  details: boolean;
  /** null: until the parent removes them */
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  viewerName: string | null;
  lastViewedAt: string | null;
}

export interface SharedChild {
  shareId: string;
  studentId: string;
  studentName: string;
  grade: string | null;
  label: ShareLabel;
  details: boolean;
  expiresAt: string | null;
}

export type ReportShareError = TestApiError;

export const SHARE_API = `${environment.apiUrl}/report-shares`;

/**
 * Report-only sharing. Parents share one child's progress with people by email; those people sign in
 * with Google and see it read-only. The Firebase ID token is added by studentAccessInterceptor.
 */
@Injectable({ providedIn: 'root' })
export class ReportShareService {
  private readonly http = inject(HttpClient);

  // ─── Parent ───

  list(studentId: string): Promise<ReportShare[]> {
    return call(this.http.get<{ shares: ReportShare[] }>(`${SHARE_API}/students/${encodeURIComponent(studentId)}`)).then((r) => r.shares ?? []);
  }

  create(studentId: string, input: { email: string; label: ShareLabel; details: boolean; expiry: ShareExpiry }): Promise<ReportShare> {
    return call(this.http.post<{ share: ReportShare }>(`${SHARE_API}/students/${encodeURIComponent(studentId)}`, input)).then((r) => r.share);
  }

  /** expiry restarts the access period from today */
  update(shareId: string, patch: { details?: boolean; label?: ShareLabel; expiry?: ShareExpiry }): Promise<ReportShare> {
    return call(this.http.patch<{ share: ReportShare }>(`${SHARE_API}/${encodeURIComponent(shareId)}`, patch)).then((r) => r.share);
  }

  remove(shareId: string): Promise<void> {
    return call(this.http.delete<{ ok: true }>(`${SHARE_API}/${encodeURIComponent(shareId)}`)).then(() => undefined);
  }

  // ─── Viewer ───

  /** Children shared with the signed-in Google account */
  mine(): Promise<SharedChild[]> {
    return call(this.http.get<{ children: SharedChild[] }>(`${SHARE_API}/mine`)).then((r) => r.children ?? []);
  }
}

/** The link a parent sends: sign in with Google, then see what's shared */
export function viewerLink(base = document.baseURI): string {
  const app = new URL(base);
  app.hash = '';
  app.search = '';
  return `${app.href}#/auth/parent-login?role=viewer`;
}

export function shareLabelText(label: ShareLabel): string {
  return SHARE_LABELS.find((l) => l.value === label)?.text ?? 'Other';
}

async function call<T>(request: Observable<T>): Promise<T> {
  try {
    return await firstValueFrom(request);
  } catch (err) {
    throw toTestApiError(err);
  }
}
