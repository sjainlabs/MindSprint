/**
 * School grades as parents pick them. Kindergarten is one grade in the app (grade 0). In India it is
 * two pre-primary years, LKG and UKG, so a child following Indian maths picks one of those; the US
 * only has Kindergarten. The parent's own word is saved and shown back to them.
 */
export interface GradeOption {
  value: string;
  label: string;
}

type Syllabus = 'india' | 'us';

const NUMBERED: readonly GradeOption[] = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Grade ${i + 1}` }));
const LKG: GradeOption = { value: 'LKG', label: 'LKG' };
const UKG: GradeOption = { value: 'UKG', label: 'UKG' };
const KINDERGARTEN: GradeOption = { value: 'K', label: 'Kindergarten' };

/** Every option, for a child whose syllabus isn't set */
export const GRADE_OPTIONS: readonly GradeOption[] = [LKG, UKG, KINDERGARTEN, ...NUMBERED];

/**
 * The grades a parent can pick for a child: LKG and UKG for Indian maths, Kindergarten for US maths,
 * all three for both or neither. The child's current grade is always kept in the list.
 */
export function gradeOptionsFor(curricula: readonly Syllabus[], current = ''): GradeOption[] {
  const india = curricula.includes('india');
  const us = curricula.includes('us');
  const early = india && !us ? [LKG, UKG] : us && !india ? [KINDERGARTEN] : [LKG, UKG, KINDERGARTEN];
  const options = [...early, ...NUMBERED];
  const now = current.trim();
  if (now && !options.some((o) => o.value.toUpperCase() === now.toUpperCase())) {
    options.unshift({ value: now, label: childGradeLabel(now) });
  }
  return options;
}

/** When the syllabus changes: LKG and UKG only exist in Indian maths, so a US-only child is in Kindergarten */
export function gradeForSyllabus(grade: string, curricula: readonly Syllabus[]): string {
  const upper = grade.trim().toUpperCase();
  if ((upper === 'LKG' || upper === 'UKG') && curricula.includes('us') && !curricula.includes('india')) return 'K';
  return grade;
}

/** Whether to name Kindergarten topics as LKG or UKG work: only for children following Indian maths */
export const usesKgYears = (curricula: readonly Syllabus[]): boolean => curricula.includes('india');

/** "LKG", "UKG", "Kindergarten", "Grade 4", as the parent picked it */
export function childGradeLabel(grade: string | number | null | undefined): string {
  const text = String(grade ?? '').trim();
  if (!text) return 'Grade not set';
  const upper = text.toUpperCase();
  if (upper === 'LKG' || upper === 'UKG') return upper;
  if (/^(K|KG|0|KINDERGARTEN)$/.test(upper)) return 'Kindergarten';
  return /^\d+$/.test(text) ? `Grade ${text}` : text;
}

/** The Kindergarten year a topic suits: the counting-to-10 bands are LKG work, the rest UKG */
export function kindergartenYear(topic: { cbseGrade?: number | null; band?: string | null; Band?: string | null }): 'LKG' | 'UKG' | null {
  if (topic.cbseGrade !== 0) return null;
  const band = String(topic.band ?? topic.Band ?? '').toUpperCase();
  if (band === '7A' || band === '6A') return 'LKG';
  if (['5A', '4A', '3A', '2A', 'A'].includes(band)) return 'UKG';
  return null;
}

/**
 * Whether to send a child to the skill check first. LKG is the first year of school maths, so there
 * is nothing below it to place them into: they start practising straight away (the check stays
 * available from the dashboard for later).
 */
export const skillCheckFirst = (grade: string | null | undefined): boolean => String(grade ?? '').trim().toUpperCase() !== 'LKG';
