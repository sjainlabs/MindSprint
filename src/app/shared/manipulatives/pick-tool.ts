export type Tool = 'ten-frame' | 'number-line' | 'blocks';

/**
 * The helper that fits a question, from the numbers in it: ten frames for adding, taking away and
 * counting up to 20, a number line for counting on and back or a missing number in a sequence, base-ten blocks
 * for two-digit numbers. Null when no tool would help (no numbers, or numbers past 99).
 */
export function pickTool(prompt: string): Tool | null {
  const numbers = (prompt.match(/\d+/g) ?? []).map(Number);
  if (!numbers.length) return null;
  const biggest = Math.max(...numbers);
  if (biggest > 99) return null;
  if (biggest > 20) return 'blocks';
  if (/just (before|after)|comes (before|after)|missing number|count (on|back)|__/i.test(prompt)) return 'number-line';
  // Ten frames for adding, taking away and counting, not for any question that happens to hold a number
  if (/[+−-]|\bmore\b|\bleft\b|altogether|in all|how many|fewer|take away|minus|plus/i.test(prompt)) return 'ten-frame';
  return null;
}
