/** A big button a child who can't read yet taps instead of typing */
export interface KidChoice {
  /** What is sent as the answer */
  value: string;
  /** What the button shows */
  label: string;
  /** A picture or symbol beside it, so the button can be "read" without words */
  icon?: string;
}

const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
];

/**
 * Answer buttons for questions whose answer is a word, so a Kindergarten child can tap rather than
 * spell it. Null when the question wants a number (the number pad) or something we can't offer.
 */
export function kidChoices(prompt: string): KidChoice[] | null {
  const text = prompt ?? '';

  if (/less,?\s*equal,?\s*or\s*greater/i.test(text)) {
    return [
      { value: 'less', label: 'less', icon: '<' },
      { value: 'equal', label: 'equal', icon: '=' },
      { value: 'greater', label: 'greater', icon: '>' },
    ];
  }

  const pick = /which (?:number )?is (?:greater|smaller|bigger|larger|more|less|fewer)\b[^?]*?(\d+)\s+or\s+(\d+)/i.exec(text);
  if (pick) return [pick[1], pick[2]].map((n) => ({ value: n, label: n }));

  const word = /number word for (?:the )?(?:digit|number)?\s*:?\s*(\d{1,2})\b/i.exec(text);
  if (word) {
    const n = Number(word[1]);
    if (n < NUMBER_WORDS.length) {
      const first = Math.max(0, Math.min(n - 1, NUMBER_WORDS.length - 4));
      // Spread the right one among its neighbours, so its place gives nothing away
      const options = [first, first + 1, first + 2, first + 3].filter((k) => k < NUMBER_WORDS.length);
      return options.map((k) => ({ value: NUMBER_WORDS[k], label: NUMBER_WORDS[k] }));
    }
  }

  if (/\btrue or false\b/i.test(text)) return [{ value: 'true', label: 'true', icon: '👍' }, { value: 'false', label: 'false', icon: '👎' }];
  if (/\byes or no\b/i.test(text)) return [{ value: 'yes', label: 'yes', icon: '👍' }, { value: 'no', label: 'no', icon: '👎' }];
  return null;
}

/** Questions that want a word or a name: these keep the keyboard */
const WORD_ANSWER = /\b(word|spell|name|what shape|which shape|what kind|explain|why|direction|left or right|up or down)\b/i;

/** Whether the answer is a whole number a child can tap on the number pad */
export function wantsNumber(prompt: string): boolean {
  if (kidChoices(prompt)) return false;
  const text = stripQuoted(prompt);
  if (NUMBER_ASKED.test(text)) return true;
  return !WORD_ANSWER.test(text);
}

/** Asks for a number outright, even when a word appears ("Write the digit for the word …") */
const NUMBER_ASKED = /\b(write the digit|as a number|how many|missing number|what number)\b/i;

/** "Write "twenty-four" as a number": the quoted word is the question, not what is asked for */
const stripQuoted = (text: string) => (text ?? '').replace(/["“][^"”]*["”]/g, '');

/** Counting pictures (dots, stars, dice…): said as nothing, so reading the question doesn't count for them */
const PICTURES = /[●⚫○★☆■□▲△◆♥❤⚀-⚅]+(?:\s*[●⚫○★☆■□▲△◆♥❤⚀-⚅]+)*/g;

/** A question the way a teacher would read it to a young child (symbols are said by the reader) */
export function questionSpeech(prompt: string): string {
  return (prompt ?? '')
    .replace(PICTURES, ' ')
    .replace(/_{2,}|\[\s*\]|\?\?/g, ' blank ')
    .replace(/\s+([,.?!:])/g, '$1')
    .replace(/:\s*([.?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
