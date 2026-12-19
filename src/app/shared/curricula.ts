/**
 * Which school maths a child follows (mirrors the backend's curricula.ts). Most topics are the same
 * maths everywhere; the few that belong to one country carry `curriculum: 'india' | 'us'`. A child
 * with nothing chosen (everyone before this setting existed) sees every topic.
 */
export type Curriculum = 'india' | 'us';

export interface CurriculumOption {
  value: Curriculum;
  label: string;
  /** What choosing it adds, in the parent's words */
  hint: string;
}

export const CURRICULUM_OPTIONS: readonly CurriculumOption[] = [
  { value: 'india', label: '🇮🇳 India', hint: 'CBSE, NCERT and ICSE: lakh and crore, GST, ICSE banking, ₹ money' },
  { value: 'us', label: '🇺🇸 US', hint: 'Common Core: US coins, SAT/ACT and AP tracks, $ money' },
];

const ORDER: readonly Curriculum[] = ['india', 'us'];

export const normaliseCurricula = (value: unknown): Curriculum[] => {
  const given = new Set(Array.isArray(value) ? value.map((item) => String(item).toLowerCase()) : []);
  return ORDER.filter((curriculum) => given.has(curriculum));
};

/** Nothing chosen means every topic */
export const fitsCurricula = (topic: { curriculum?: string | null }, curricula: readonly Curriculum[]): boolean =>
  curricula.length === 0 || !topic.curriculum || curricula.includes(topic.curriculum as Curriculum);

/**
 * The class a child meets a topic in (mirrors the backend's gradeFor): a child who follows only the US
 * curriculum gets the topic's Common Core grade where it has one; everyone else keeps the CBSE class.
 */
export const gradeFor = (topic: { cbseGrade: number; usGrade?: number }, curricula: readonly Curriculum[]): number =>
  curricula.length === 1 && curricula[0] === 'us' && typeof topic.usGrade === 'number' ? topic.usGrade : topic.cbseGrade;

/** A starting choice for a new child, from the browser's time zone; the parent can change it */
export const guessCurricula = (): Curriculum[] => {
  let zone = '';
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    zone = '';
  }
  if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return ['india'];
  if (zone.startsWith('America/') || zone.startsWith('US/') || zone === 'Pacific/Honolulu') return ['us'];
  return ['india', 'us'];
};

/** "India", "US" or "India and US", for a child's card */
export const curriculaText = (curricula: readonly Curriculum[]): string => {
  const chosen = curricula.length === 0 ? ORDER : curricula;
  return chosen.map((curriculum) => (curriculum === 'india' ? 'India' : 'US')).join(' and ');
};
