/**
 * The optional skill band re-check: offered 4 weeks after the last check, so a kid who has been
 * practising can see their band go up. "Maybe later" hides it for a week on this device.
 */
export const RECHECK_DAYS = 28;
export const SNOOZE_DAYS = 7;
const DAY_MS = 86_400_000;

const snoozeKey = (studentId: string) => `skillRecheckSnooze:${studentId}`;

/** Days since the last check, or null when the date is missing or unreadable */
export const daysSinceCheck = (checkedAt: string | null | undefined, now: Date = new Date()): number | null => {
  const time = checkedAt ? Date.parse(checkedAt) : NaN;
  return Number.isFinite(time) ? Math.floor((now.getTime() - time) / DAY_MS) : null;
};

/** Four weeks or more since the last check */
export const recheckDue = (checkedAt: string | null | undefined, now: Date = new Date()): boolean => {
  const days = daysSinceCheck(checkedAt, now);
  return days !== null && days >= RECHECK_DAYS;
};

const storage = (): Storage | null => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

export const recheckSnoozed = (studentId: string, now: Date = new Date()): boolean => {
  const until = Date.parse(storage()?.getItem(snoozeKey(studentId)) ?? '');
  return Number.isFinite(until) && until > now.getTime();
};

export const snoozeRecheck = (studentId: string, now: Date = new Date()): void => {
  storage()?.setItem(snoozeKey(studentId), new Date(now.getTime() + SNOOZE_DAYS * DAY_MS).toISOString());
};

/** Whether to invite the kid to re-check now: due, and not put off with "Maybe later" */
export const offerRecheck = (studentId: string, checkedAt: string | null | undefined, now: Date = new Date()): boolean =>
  recheckDue(checkedAt, now) && !recheckSnoozed(studentId, now);
