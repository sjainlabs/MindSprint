import { byTeachingOrder, groupByCategory } from './topic-order';

describe('topic order', () => {
  it('sorts by grade, then teaching order, with topics outside the plan last', () => {
    const topics = [
      { name: 'Comparing Fractions', grade: 3, order: 40 },
      { name: 'Adding Fractions', grade: 3, order: 12 },
      { name: 'Challenge: Missing Digits', grade: 3, order: null },
      { name: 'Unit Fractions', grade: 2, order: 90 },
    ];
    expect([...topics].sort(byTeachingOrder).map((t) => t.name)).toEqual([
      'Unit Fractions',
      'Adding Fractions',
      'Comparing Fractions',
      'Challenge: Missing Digits',
    ]);
  });

  it('groups by kind of maths in a fixed order, keeping the teaching order inside each group', () => {
    const topics = [
      { id: 'frac-1', category: 'Fractions' },
      { id: 'add-1', category: 'Addition' },
      { id: 'frac-2', category: 'Fractions' },
      { id: 'sub-1', category: 'Subtraction' },
      { id: 'add-2', category: 'Addition' },
    ];
    expect(groupByCategory(topics, (t) => t.category).map((g) => [g.category, g.topics.map((t) => t.id)])).toEqual([
      ['Addition', ['add-1', 'add-2']],
      ['Subtraction', ['sub-1']],
      ['Fractions', ['frac-1', 'frac-2']],
    ]);
  });
});
