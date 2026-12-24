import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

/* ---------------- Types (mirror /api/admin/report) ---------------- */

export type AdminTrialState = 'unlimited' | 'active' | 'warning' | 'ended' | 'closed';

export interface AdminChildRow {
  id: string;
  name: string;
  grade: string;
  joinedAt: string | null;
  hours: number;
  hoursLast7: number;
  sheets: number;
  sheetsLast7: number;
  lastActive: string | null;
  trial: AdminTrialState;
  /** The parent removed this child (record and history kept); null or missing while on their dashboard */
  removedAt?: string | null;
  /** Skill bands moved from the first check to the latest, and hours practised in between */
  progress?: { checks: number; bandChange: number; hours: number } | null;
  /** First sign-in with the login code (recorded from Dec 2026); null if never */
  codeFirstUsedAt?: string | null;
  skillCheck?: 'not-started' | 'in-progress' | 'done' | 'skipped';
  /** What the child has used; missing from older servers */
  usage?: AdminChildUsage;
}

export interface AdminChildUsage { worksheets: number; tests: number; dailyDays: number; abacusRounds: number; cardReviews: number }

/** Children who have used each part of the app, ever and in the last 7 days */
export type AdminFeatureUse = Record<'skillCheck' | 'worksheets' | 'tests' | 'daily' | 'abacus' | 'flashCards', { ever: number; last7: number }>;

export interface AdminFamilyRow {
  parentId: string;
  parentName: string;
  email: string;
  signedUpAt: string | null;
  lastSignInAt: string | null;
  hours: number;
  children: AdminChildRow[];
}

export interface AdminPeriod {
  /** YYYY-MM-DD: the Monday of a week, or the day */
  start: string;
  newParents: number;
  newChildren: number;
  activeChildren: number;
  hours: number;
  sheets: number;
}

export interface AdminReport {
  generatedAt: string;
  totals: {
    parents: number;
    newParentsLast7: number;
    newParentsLast30: number;
    parentsWithoutChild: number;
    families: number;
    children: number;
    /** Removed by their parent; not in children */
    childrenRemoved?: number;
    /** Children with two or more skill checks, and how far they moved per hour of practice */
    outcomes?: { childrenRechecked: number; averageBandChange: number; averageHours: number; bandsPer10Hours: number };
    newChildrenLast7: number;
    newChildrenLast30: number;
    childrenNeverPractised: number;
    /** Where children stop between being added and practising; missing from older servers */
    funnel?: { added: number; codeUsed: number; opened: number; skillCheckStarted: number; skillCheckDone: number; skillCheckSkipped: number; practised: number };
    /** Missing from older servers */
    features?: AdminFeatureUse;
    teachers: number;
    activeChildrenLast7: number;
    activeChildrenLast30: number;
    hoursAllTime: number;
    hoursLast7: number;
    sheetsLast7: number;
    trial: Record<AdminTrialState, number>;
    proposalsWaiting: number;
    proposalsTotal: number;
  };
  weekly: AdminPeriod[];
  daily: AdminPeriod[];
  families: AdminFamilyRow[];
}

/** The admin report. The backend allows only the emails in its ADMIN_EMAILS setting. */
@Injectable({ providedIn: 'root' })
export class AdminReportService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/admin`;

  /** Whether the signed-in account may open the report; false on any error */
  async isAdmin(): Promise<boolean> {
    try {
      const { admin } = await firstValueFrom(this.http.get<{ admin: boolean }>(`${this.base}/me`));
      return admin === true;
    } catch {
      return false;
    }
  }

  /** refresh skips the backend's 5-minute cache */
  report(refresh = false): Promise<AdminReport> {
    return firstValueFrom(this.http.get<AdminReport>(`${this.base}/report`, { params: refresh ? { refresh: '1' } : {} }));
  }
}
