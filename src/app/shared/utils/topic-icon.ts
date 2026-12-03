/**
 * An icon and colour for each topic, picked from what the topic is about, so cards are easy to tell
 * apart at a glance. The first rule whose pattern matches the topic's id or name wins, so the more
 * specific kinds (fraction puzzles, polynomial division) come before the general ones (division).
 */
export interface TopicLook {
  icon: string;
  color: string;
}

const RULES: Array<[RegExp, string, string]> = [
  // Optional stretch tracks
  [/^challenge-|olympiad|puzzle/, '🧩', '#d97706'],
  [/^sat-|\bsat\b|\bact\b/, '🎯', '#0284c7'],
  [/^adv-/, '🎓', '#7c3aed'],

  // Kindergarten and early years
  [/colou?ring/, '🖍️', '#db2777'],
  [/^-\w+-straight-lines|number-writing|writing-numbers/, '✏️', '#ea580c'],
  [/shapes-basic|shapes-pictures/, '🔷', '#2563eb'],
  [/k-add|k-subtract|with pictures|counting pictures|more-or-fewer|fewer/, '🍎', '#dc2626'],
  [/\bcount|dots|sorting/, '🧮', '#ea580c'],

  // Algebra before arithmetic, so "dividing polynomials" isn't division
  [/polynomial|remainder-theorem|factor-theorem|quadratic|special-products|surds/, '🔤', '#4f46e5'],
  [/progression|sequences-series/, '🔁', '#0d9488'],
  [/calculus|derivative|integral|limit|differential|continuity|area-under|increasing/, '📈', '#4f46e5'],
  [/trig|sines|cosines|heights-distances/, '📐', '#7c3aed'],
  [/complex/, '🌀', '#7c3aed'],

  // Fractions and their kin
  [/fraction|improper|mixed number|^f-mixed-/, '🍕', '#ea580c'],
  [/\blcm\b|\bhcf\b|lcm-|hcf|factors-and-primes|divisibility|counting-factors|last-digits/, '🔗', '#0891b2'],
  [/decimal/, '🔟', '#0284c7'],
  [/percent|discount|profit/, '💯', '#e11d48'],
  [/\bratio|proportion/, '⚖️', '#0d9488'],
  [/interest|gst|deposit|shares|dividend/, '🏦', '#15803d'],
  [/money|coin/, '💰', '#ca8a04'],
  [/time|clock|calendar/, '⏰', '#9333ea'],

  // The four operations
  [/divi|remainder/, '➗', '#2563eb'],
  [/cube/, '🧊', '#0891b2'],
  [/multipl|times|products|multiply/, '✖️', '#7c3aed'],
  [/subtract|taking-away/, '➖', '#dc2626'],
  [/add|sum|plus/, '➕', '#16a34a'],
  [/order-of-operations/, '🧮', '#4f46e5'],

  // Numbers
  [/roman/, '🏛️', '#a16207'],
  [/indian-international/, '🌏', '#0d9488'],
  [/integer|negative/, '🌡️', '#0284c7'],
  [/exponent|powers|standard-form|exponential/, '🚀', '#7c3aed'],
  [/round|estimat/, '≈', '#0d9488'],
  [/place-value|expanded/, '🏠', '#ca8a04'],
  [/compar|bigger|smaller/, '🔍', '#0891b2'],
  [/review/, '🔁', '#64748b'],
  [/number|sequenc|numeral|reading|patterns|real-numbers|rational/, '🔢', '#2563eb'],

  // Algebra and functions
  [/linear-programming|inequalit/, '📉', '#4f46e5'],
  [/algebra|equation|expression|substitution|variable|functions/, '🔤', '#4f46e5'],

  // Shapes and space
  [/symmetry|reflection/, '🦋', '#db2777'],
  [/tiling/, '🧱', '#ea580c'],
  [/faces-edges|three-d|3d-geometry/, '🧊', '#0891b2'],
  [/circle|arc|sector|conic/, '⭕', '#e11d48'],
  [/volume|surface-area|composite/, '📦', '#a16207'],
  [/area|perimeter|heron/, '🟩', '#16a34a'],
  [/coordinate|straight-lines|distance-section/, '📍', '#dc2626'],
  [/map|grid|direction|position/, '🗺️', '#0d9488'],
  [/shape|geometr|triangle|polygon|angle|lines|congruent|similar|pythag|euclid|construction/, '📐', '#2563eb'],

  // Measuring
  [/weight|capacity/, '⚖️', '#ca8a04'],
  [/length|measur|conversion/, '📏', '#ea580c'],

  // Data and chance
  [/probab|permutation|combination|binomial|pigeonhole|counting/, '🎲', '#9333ea'],
  [/data|statistic|mean|median|quartile|grouped|dispersion|sampling/, '📊', '#0284c7'],

  // Higher maths
  [/vector/, '➡️', '#0d9488'],
  [/matri|determinant/, '🔲', '#64748b'],
  [/sets|relations/, '🗂️', '#ca8a04'],
];

export const DEFAULT_TOPIC_LOOK: TopicLook = { icon: '📘', color: '#4F46E5' };

export function topicLook(topic: { id?: string | null; name?: string | null }): TopicLook {
  const text = `${topic.id ?? ''} ${topic.name ?? ''}`.toLowerCase();
  for (const [pattern, icon, color] of RULES) {
    if (pattern.test(text)) return { icon, color };
  }
  return DEFAULT_TOPIC_LOOK;
}
