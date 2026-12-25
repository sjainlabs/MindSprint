import { compound, emi, money, parseNumbers, quadratic, ruleOf72, savingsByYear, stats } from './real-world-math';

describe('Real-world maths', () => {
  it('works out a loan EMI like a bank calculator', () => {
    // ₹10 lakh at 9% for 20 years is about ₹8,997 a month
    expect(Math.round(emi(1_000_000, 9, 240))).toBe(8997);
    // $200,000 at 6% for 30 years is about $1,199.10 a month
    expect(emi(200_000, 6, 360)).toBeCloseTo(1199.1, 1);
    expect(emi(1200, 0, 12)).toBe(100);
  });

  it('grows monthly savings and lump sums', () => {
    const rows = savingsByYear(1000, 0, 2);
    expect(rows).toEqual([{ year: 1, paidIn: 12000, value: 12000 }, { year: 2, paidIn: 24000, value: 24000 }]);
    // 100 a month for a year at 12% a year (1% a month): the future value of an annuity
    expect(savingsByYear(100, 12, 1)[0].value).toBeCloseTo(100 * ((1.01 ** 12 - 1) / 0.01), 6);
    expect(compound(1000, 10, 2)).toBeCloseTo(1210, 6);
    expect(ruleOf72(8)).toBe(9);
  });

  it('finds the turning point and the crossings of a quadratic', () => {
    expect(quadratic(1, -4, 3)).toEqual({ vertex: { x: 2, y: -1 }, roots: [1, 3] });
    expect(quadratic(1, 0, 1).roots).toEqual([]);
    expect(quadratic(1, -2, 1).roots).toEqual([1]);
    expect(quadratic(0, 2, -4)).toEqual({ vertex: null, roots: [2] });
  });

  it('summarises a list of numbers', () => {
    expect(stats([3, 7, 7, 2, 9])).toEqual({ count: 5, mean: 5.6, median: 7, mode: [7], range: 7, min: 2, max: 9 });
    expect(stats([1, 2, 3, 4])!.median).toBe(2.5);
    expect(stats([1, 2, 3])!.mode).toEqual([]);
    expect(stats([])).toBeNull();
    expect(parseNumbers('12, 15 9;20 and -3.5')).toEqual([12, 15, 9, 20, -3.5]);
  });

  it('shows money in rupees with lakhs, or dollars', () => {
    expect(money(1234567, 'INR')).toBe('₹12,34,567');
    expect(money(1234567, 'USD')).toBe('$1,234,567');
  });
});
