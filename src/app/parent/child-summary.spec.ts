import { daysIdle, lastPractised, summariseChild } from './child-summary';

describe('summariseChild', () => {
  const now = new Date('2026-12-05T18:00:00');
  const at = (day: string) => new Date(`${day}T10:00:00`).toISOString();

  it('adds up the last 7 days and counts the days in a row', () => {
    const summary = summariseChild(
      [
        { kind: 'worksheet', at: at('2026-12-05'), seconds: 600, questions: 10, correct: 8 },
        { kind: 'daily', date: '2026-12-04', seconds: 300, questions: 10, correct: 9 },
        { kind: 'topic-test', at: at('2026-12-03'), seconds: 1200, questions: 20, correct: 15 },
        // A gap on the 2nd breaks the run; the 1st still counts for the week
        { kind: 'worksheet', at: at('2026-12-01'), seconds: 120, questions: 0, correct: 0 },
        // Older than a week: not in the totals
        { kind: 'worksheet', at: at('2026-11-20'), seconds: 6000, questions: 50, correct: 10 },
      ],
      [{ status: 'accepted' }, { status: 'open' }],
      now,
    );
    expect(summary).toEqual({ lastDay: '2026-12-05', minutes: 37, sheets: 3, accuracy: 80, streak: 3, activeDays: 5, suggestionWaiting: true });
  });

  it('keeps a streak alive until the end of today, and says when they last practised', () => {
    const summary = summariseChild([{ kind: 'daily', date: '2026-12-04', seconds: 60, questions: 5, correct: 5 }], [], now);
    expect(summary.streak).toBe(1);
    expect(lastPractised(summary.lastDay, now)).toBe('yesterday');
    expect(lastPractised('2026-12-01', now)).toBe('4 days ago');
    expect(daysIdle('2026-12-01', now)).toBe(4);
  });

  it('is empty for a child who has not started', () => {
    const summary = summariseChild([], [], now);
    expect(summary).toEqual({ lastDay: null, minutes: 0, sheets: 0, accuracy: null, streak: 0, activeDays: 0, suggestionWaiting: false });
    expect(lastPractised(null, now)).toBe('not yet');
    expect(daysIdle(null, now)).toBeNull();
  });
});
