import { daysSinceCheck, offerRecheck, recheckDue, recheckSnoozed, RECHECK_DAYS, snoozeRecheck, SNOOZE_DAYS } from './skill-recheck';

describe('skill band re-check every 4 weeks', () => {
  const checked = '2026-11-01T10:00:00.000Z';
  const day = (n: number) => new Date(Date.parse(checked) + n * 86_400_000);

  beforeEach(() => localStorage.clear());

  it('is due 4 weeks after the last check, not before', () => {
    expect(RECHECK_DAYS).toBe(28);
    expect(recheckDue(checked, day(27))).toBe(false);
    expect(recheckDue(checked, day(28))).toBe(true);
    expect(recheckDue(checked, day(90))).toBe(true);
    expect(daysSinceCheck(checked, day(30))).toBe(30);
  });

  it('is never due without a readable date', () => {
    expect(recheckDue(undefined, day(60))).toBe(false);
    expect(recheckDue('', day(60))).toBe(false);
    expect(recheckDue('not a date', day(60))).toBe(false);
  });

  it('"Maybe later" hides it for a week for that child only, then it comes back', () => {
    snoozeRecheck('mia', day(30));
    expect(recheckSnoozed('mia', day(30))).toBe(true);
    expect(offerRecheck('mia', checked, day(30 + SNOOZE_DAYS - 1))).toBe(false);
    expect(offerRecheck('raj', checked, day(30))).toBe(true);
    expect(offerRecheck('mia', checked, day(30 + SNOOZE_DAYS))).toBe(true);
  });

  it('is not offered after a fresh check, even if it was put off before', () => {
    snoozeRecheck('mia', day(30));
    const retaken = day(31).toISOString();
    expect(offerRecheck('mia', retaken, day(40))).toBe(false);
    expect(offerRecheck('mia', retaken, day(31 + RECHECK_DAYS))).toBe(true);
  });
});
