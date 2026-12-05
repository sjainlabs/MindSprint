import type { ActivityItem } from '../services/learning-api.service';

/** One child at a glance on the parent dashboard */
export interface ChildSummary {
  /** The last day they practised, as yyyy-mm-dd on this device, or null when never */
  lastDay: string | null;
  /** The last 7 days, today included */
  minutes: number;
  sheets: number;
  /** Share of questions right this week, 0–100, or null with no questions */
  accuracy: number | null;
  /** Days in a row with some practice, ending today or yesterday */
  streak: number;
  /** Every day they have ever practised on */
  activeDays: number;
  /** An AI suggestion is waiting for the parent or teacher to review */
  suggestionWaiting: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** A date as yyyy-mm-dd in this device's time zone */
export const localDay = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const dayOf = (item: ActivityItem): string | null => {
  if (item.date) return item.date.slice(0, 10);
  if (!item.at) return null;
  const at = new Date(item.at);
  return Number.isNaN(at.getTime()) ? null : localDay(at);
};

const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T12:00:00`) - Date.parse(`${from}T12:00:00`)) / DAY_MS);

export function summariseChild(items: readonly ActivityItem[], proposals: ReadonlyArray<{ status?: string }>, now = new Date()): ChildSummary {
  const today = localDay(now);
  const days = new Set<string>();
  let [seconds, sheets, questions, correct] = [0, 0, 0, 0];
  for (const item of items) {
    const day = dayOf(item);
    if (!day || day > today) continue;
    days.add(day);
    if (daysBetween(day, today) > 6) continue;
    seconds += item.seconds || 0;
    if (item.kind !== 'daily') sheets += 1;
    questions += item.questions || 0;
    correct += item.correct || 0;
  }
  const sorted = [...days].sort();
  const lastDay = sorted.at(-1) ?? null;

  let streak = 0;
  if (lastDay && daysBetween(lastDay, today) <= 1) {
    const cursor = new Date(`${lastDay}T12:00:00`);
    while (days.has(localDay(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  return {
    lastDay,
    minutes: Math.round(seconds / 60),
    sheets,
    accuracy: questions ? Math.round((correct / questions) * 100) : null,
    streak,
    activeDays: days.size,
    suggestionWaiting: proposals.some((proposal) => proposal.status === 'open'),
  };
}

/** "today", "yesterday", "3 days ago" or "not yet" */
export function lastPractised(lastDay: string | null, now = new Date()): string {
  if (!lastDay) return 'not yet';
  const ago = daysBetween(lastDay, localDay(now));
  return ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`;
}

/** Days since the last practice, or null when they have never practised */
export function daysIdle(lastDay: string | null, now = new Date()): number | null {
  return lastDay ? Math.max(0, daysBetween(lastDay, localDay(now))) : null;
}
