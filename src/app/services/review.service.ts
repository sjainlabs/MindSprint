import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { toTestApiError } from './test-api-error';

/* ---------------- Types (mirror /api/reviews and /api/admin/reviews) ---------------- */

export interface Review {
  rating: number;
  comment: string;
  /** The parent agreed MindSprint may quote it, with their first name and their children's grades */
  quoteOk: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReview extends Review {
  parentId: string;
  email: string;
  name: string;
  grades: string[];
  childCount: number;
}

export interface ReviewSummary {
  count: number;
  average: number | null;
  /** How many gave 1, 2, 3, 4 and 5 stars */
  stars: [number, number, number, number, number];
}

export const MAX_REVIEW_LENGTH = 2000;

/** A parent's own rating and feedback; the admin reads them all. The ID token comes from the interceptor. */
@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/reviews`;

  mine(): Promise<Review | null> {
    return call(this.http.get<{ review: Review | null }>(`${this.base}/mine`)).then((r) => r.review ?? null);
  }

  save(input: { rating: number; comment: string; quoteOk: boolean }): Promise<Review> {
    return call(this.http.put<{ review: Review }>(`${this.base}/mine`, input)).then((r) => r.review);
  }

  remove(): Promise<void> {
    return call(this.http.delete<{ ok: true }>(`${this.base}/mine`)).then(() => undefined);
  }

  /** Admins only */
  all(): Promise<{ summary: ReviewSummary; reviews: AdminReview[] }> {
    return call(this.http.get<{ summary: ReviewSummary; reviews: AdminReview[] }>(`${environment.apiUrl}/admin/reviews`));
  }
}

async function call<T>(request: Observable<T>): Promise<T> {
  try {
    return await firstValueFrom(request);
  } catch (err) {
    throw toTestApiError(err);
  }
}
