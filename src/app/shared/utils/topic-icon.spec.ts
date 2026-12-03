import { DEFAULT_TOPIC_LOOK, topicLook } from './topic-icon';

describe('topicLook', () => {
  const icon = (id: string, name: string) => topicLook({ id, name }).icon;

  it('gives each kind of topic its own icon', () => {
    expect(icon('addition-3-digit', '3-Digit Addition')).toBe('➕');
    expect(icon('subtraction-4-digit', '4-Digit Subtraction')).toBe('➖');
    expect(icon('multiplication-2x2', '2×2 Multiplication')).toBe('✖️');
    expect(icon('division-easy-remainders', 'Division with Easy Remainders')).toBe('➗');
    expect(icon('fractions-compare', 'Comparing Fractions')).toBe('🍕');
    expect(icon('decimals-intro', 'Decimal Introduction')).toBe('🔟');
    expect(icon('time-basics', 'Telling Time')).toBe('⏰');
    expect(icon('money-operations', 'Money Operations')).toBe('💰');
    expect(icon('weight-capacity', 'Weight and Capacity')).toBe('⚖️');
    expect(icon('measuring-length', 'Measuring Length')).toBe('📏');
    expect(icon('data-handling', 'Data Handling')).toBe('📊');
    expect(icon('probability-basics', 'Probability')).toBe('🎲');
    expect(icon('k-add-within-5', 'Adding with Pictures (to 5)')).toBe('🍎');
    expect(icon('-6A-coloring-1', 'Coloring 1')).toBe('🖍️');
    expect(icon('challenge-missing-digits', 'Challenge: Missing Digit Puzzles')).toBe('🧩');
  });

  it('picks the specific kind over a word that only looks related', () => {
    // "discount" is not counting, "dividing polynomials" is algebra, mixed whole-number sums are not fractions
    expect(icon('profit-loss-discount', 'Profit, Loss and Discount')).toBe('💯');
    expect(icon('dividing-polynomials', 'Dividing Polynomials')).toBe('🔤');
    expect(icon('mixed-multiply-divide', 'Mixed Multiplication and Division')).toBe('➗');
    expect(icon('F-mixed-add-1', 'Mixed Number Addition')).toBe('🍕');
    expect(icon('ratio-proportion-icse', 'Ratio and Proportion: Componendo–Dividendo')).toBe('⚖️');
    expect(icon('differential-equations', 'Differential Equations')).toBe('📈');
    expect(icon('integers-operations', 'Integer Operations')).toBe('🌡️');
  });

  it('falls back to a book for anything unknown, and always gives a colour', () => {
    expect(topicLook({ id: 'zzz', name: 'Something new' })).toEqual(DEFAULT_TOPIC_LOOK);
    expect(topicLook({ id: 'hcf', name: 'HCF' }).color).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
