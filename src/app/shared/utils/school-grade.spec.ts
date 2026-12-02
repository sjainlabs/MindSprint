import { childGradeLabel, gradeForSyllabus, gradeOptionsFor, kindergartenYear, usesKgYears } from './school-grade';

const values = (curricula: Array<'india' | 'us'>, current = '') => gradeOptionsFor(curricula, current).map((o) => o.value);

describe('Kindergarten as LKG and UKG for Indian maths', () => {
  it('offers LKG and UKG for Indian maths, only Kindergarten for US maths, and all three for both or unset', () => {
    expect(values(['india']).slice(0, 3)).toEqual(['LKG', 'UKG', '1']);
    expect(values(['us']).slice(0, 2)).toEqual(['K', '1']);
    expect(values(['india', 'us']).slice(0, 4)).toEqual(['LKG', 'UKG', 'K', '1']);
    expect(values([]).slice(0, 4)).toEqual(['LKG', 'UKG', 'K', '1']);
    expect(values(['us'])).not.toContain('LKG');
    expect(values(['india'])).toHaveLength(14);
  });

  it('keeps a child\'s current grade in the list, so editing never blanks it', () => {
    expect(values(['india'], 'K')[0]).toBe('K');
    expect(gradeOptionsFor(['india'], 'K')[0].label).toBe('Kindergarten');
    expect(values(['india'], 'UKG').filter((v) => v === 'UKG')).toHaveLength(1);
  });

  it('turns LKG or UKG into Kindergarten when the child switches to US maths only', () => {
    expect(gradeForSyllabus('LKG', ['us'])).toBe('K');
    expect(gradeForSyllabus('UKG', ['us'])).toBe('K');
    expect(gradeForSyllabus('UKG', ['india', 'us'])).toBe('UKG');
    expect(gradeForSyllabus('3', ['us'])).toBe('3');
  });

  it('shows the grade the way the parent picked it', () => {
    expect(childGradeLabel('LKG')).toBe('LKG');
    expect(childGradeLabel('ukg')).toBe('UKG');
    expect(childGradeLabel('K')).toBe('Kindergarten');
    expect(childGradeLabel('4')).toBe('Grade 4');
    expect(childGradeLabel('')).toBe('Grade not set');
  });

  it('names Kindergarten topics LKG (counting to 10) or UKG (numbers to 50, number words), for Indian maths only', () => {
    expect(kindergartenYear({ cbseGrade: 0, band: '6A' })).toBe('LKG');
    expect(kindergartenYear({ cbseGrade: 0, Band: '5A' })).toBe('UKG');
    expect(kindergartenYear({ cbseGrade: 0, band: '4A' })).toBe('UKG');
    expect(kindergartenYear({ cbseGrade: 1, band: 'A' })).toBeNull();
    expect(usesKgYears(['india'])).toBe(true);
    expect(usesKgYears(['india', 'us'])).toBe(true);
    expect(usesKgYears(['us'])).toBe(false);
    expect(usesKgYears([])).toBe(false);
  });
});
