/**
 * Topic lists show topics grade by grade, in the order the plan teaches them, grouped by the kind of
 * maths (category). The backend sends each topic's category and order; this keeps every list the same.
 */

/** The order categories appear in inside a grade; matches the backend's TOPIC_CATEGORIES */
export const TOPIC_CATEGORIES = [
  'Numbers and Counting',
  'Addition',
  'Subtraction',
  'Addition and Subtraction',
  'Multiplication',
  'Division',
  'Multiplication and Division',
  'Factors and Multiples',
  'Fractions',
  'Decimals',
  'Percentages and Ratio',
  'Negative Numbers',
  'Algebra',
  'Shapes and Geometry',
  'Perimeter, Area and Volume (Mensuration)',
  'Measurement',
  'Time and Money',
  'Data and Probability',
  'Trigonometry',
  'Calculus',
  'Challenge and Exam Practice',
];

export const categoryRank = (category: string | null | undefined): number => {
  const rank = TOPIC_CATEGORIES.indexOf(category ?? '');
  return rank === -1 ? TOPIC_CATEGORIES.length : rank;
};

/**
 * Grade, then teaching order, with topics outside the plan last. Ties keep the order they came in
 * (Array.prototype.sort is stable), so a list without orders is left as the catalog gives it.
 */
export const byTeachingOrder = (
  a: { grade: number; order?: number | null; name: string },
  b: { grade: number; order?: number | null; name: string },
): number =>
  a.grade - b.grade
  || (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);

/**
 * Topics already in teaching order, split by category: categories in their fixed order, topics
 * inside each keeping theirs.
 */
export const groupByCategory = <T>(topics: T[], categoryOf: (topic: T) => string | null | undefined): Array<{ category: string; topics: T[] }> => {
  const groups = new Map<string, T[]>();
  for (const topic of topics) {
    const category = categoryOf(topic) || 'Other';
    groups.set(category, [...(groups.get(category) ?? []), topic]);
  }
  return [...groups.entries()]
    .sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]))
    .map(([category, list]) => ({ category, topics: list }));
};
