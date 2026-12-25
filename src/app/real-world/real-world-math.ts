// The maths behind the real-life explorers, kept apart from the pages so it can be tested.

/** Monthly loan payment (EMI) for a loan of P at a yearly rate (percent) over n months */
export function emi(principal: number, yearlyRatePercent: number, months: number): number {
  if (months <= 0) return 0;
  const r = yearlyRatePercent / 12 / 100;
  if (r === 0) return principal / months;
  const growth = (1 + r) ** months;
  return (principal * r * growth) / (growth - 1);
}

/** Saving the same amount every month at a yearly rate, compounded monthly: the balance after each year */
export function savingsByYear(monthly: number, yearlyRatePercent: number, years: number): Array<{ year: number; paidIn: number; value: number }> {
  const r = yearlyRatePercent / 12 / 100;
  const rows = [];
  let value = 0;
  for (let month = 1; month <= years * 12; month++) {
    value = value * (1 + r) + monthly;
    if (month % 12 === 0) rows.push({ year: month / 12, paidIn: monthly * month, value });
  }
  return rows;
}

/** One lump sum growing with yearly compounding */
export const compound = (principal: number, yearlyRatePercent: number, years: number): number => principal * (1 + yearlyRatePercent / 100) ** years;

/** Rule of 72: roughly how many years money takes to double */
export const ruleOf72 = (yearlyRatePercent: number): number => (yearlyRatePercent > 0 ? 72 / yearlyRatePercent : Infinity);

/** y = ax² + bx + c: its turning point and where it crosses the x-axis */
export function quadratic(a: number, b: number, c: number): { vertex: { x: number; y: number } | null; roots: number[] } {
  if (a === 0) return { vertex: null, roots: b === 0 ? [] : [-c / b] };
  const vx = -b / (2 * a);
  const d = b * b - 4 * a * c;
  const roots = d < 0 ? [] : d === 0 ? [vx] : [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)].sort((p, q) => p - q);
  return { vertex: { x: vx, y: a * vx * vx + b * vx + c }, roots };
}

export interface Stats { count: number; mean: number; median: number; mode: number[]; range: number; min: number; max: number }

/** Mean, median, mode(s) and range of a list of numbers */
export function stats(values: number[]): Stats | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const top = Math.max(...counts.values());
  // No mode when every value appears once
  const mode = top === 1 ? [] : [...counts.entries()].filter(([, n]) => n === top).map(([v]) => v).sort((a, b) => a - b);
  return { count: values.length, mean: values.reduce((s, v) => s + v, 0) / values.length, median, mode, range: sorted.at(-1)! - sorted[0], min: sorted[0], max: sorted.at(-1)! };
}

/** Numbers typed any way: "12, 15 9;20" → [12, 15, 9, 20] */
export const parseNumbers = (text: string): number[] =>
  (text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter((n) => Number.isFinite(n)).slice(0, 200);

/** Money in the child's currency: ₹ with lakh grouping in India, $ otherwise */
export const money = (amount: number, currency: 'INR' | 'USD'): string =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Math.round(amount));
