import { GuideFilters, GuideRow, matchesGuide } from './study-guide-index-page.component';

const row = (overrides: Partial<GuideRow>): GuideRow => ({
  id: 'trigonometry',
  title: 'Trigonometry',
  summary: 'In a right-angled triangle, the sides are named from the angle you are looking at.',
  topics: [],
  grades: [9],
  category: 'Trigonometry',
  categories: ['Trigonometry'],
  haystack: 'trigonometry \n in a right-angled triangle \n soh cah toa \n trigonometry',
  ...overrides,
});
const none: GuideFilters = { search: '', band: null, grade: null, category: null };

describe('study guide filters', () => {
  it('finds a guide by any words it teaches, in any order and case', () => {
    expect(matchesGuide(row({}), { ...none, search: 'SOH cah' })).toBe(true);
    expect(matchesGuide(row({}), { ...none, search: 'toa triangle' })).toBe(true);
    expect(matchesGuide(row({}), { ...none, search: 'toa fraction' })).toBe(false);
  });

  it('keeps guides with a topic in the chosen band or grade', () => {
    const spans = row({ grades: [8, 9] });
    expect(matchesGuide(spans, { ...none, band: '6-8' })).toBe(true);
    expect(matchesGuide(spans, { ...none, band: '9-10' })).toBe(true);
    expect(matchesGuide(spans, { ...none, band: '3-5' })).toBe(false);
    expect(matchesGuide(spans, { ...none, grade: 9 })).toBe(true);
    expect(matchesGuide(spans, { ...none, grade: 10 })).toBe(false);
    expect(matchesGuide(row({ grades: [0] }), { ...none, band: 'k-2', grade: 0 })).toBe(true);
  });

  it('filters by any of a guide\'s topic types, combined with the other filters', () => {
    const mixed = row({ categories: ['Algebra', 'Trigonometry'] });
    expect(matchesGuide(mixed, { ...none, category: 'Algebra' })).toBe(true);
    expect(matchesGuide(mixed, { ...none, category: 'Fractions' })).toBe(false);
    expect(matchesGuide(mixed, { ...none, category: 'Algebra', grade: 9, search: 'soh' })).toBe(true);
    expect(matchesGuide(mixed, { ...none, category: 'Algebra', grade: 7, search: 'soh' })).toBe(false);
  });
});
