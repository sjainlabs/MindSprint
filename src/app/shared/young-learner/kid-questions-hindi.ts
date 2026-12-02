import { questionSpeech } from './kid-questions';

/**
 * Kindergarten questions said in Hindi, for children whose family picked Hindi. Question pages stay in
 * English on screen (answers are checked in English), so this only changes what is read aloud. Each
 * pattern the Kindergarten topics use has a spoken Hindi version; anything else returns null and is
 * read in English as before. Numbers stay as digits: the Hindi voice says them in Hindi.
 */

const THINGS: Record<string, string> = {
  apples: 'सेब', apple: 'सेब',
  bananas: 'केले', banana: 'केला',
  fish: 'मछलियाँ',
  ducks: 'बत्तखें', duck: 'बत्तख',
  stars: 'तारे', star: 'तारा',
  cars: 'गाड़ियाँ', car: 'गाड़ी',
  balloons: 'गुब्बारे', balloon: 'गुब्बारा',
  puppies: 'पिल्ले', puppy: 'पिल्ला',
  dots: 'बिंदु', objects: 'चीज़ें',
};

const SHAPES: Record<string, string> = { triangle: 'त्रिभुज', square: 'वर्ग', rectangle: 'आयत', circle: 'वृत्त' };

const LEAVE: Record<string, string> = {
  'are eaten': 'खा लिए गए',
  'swim away': 'तैरकर चली गईं',
  'fly away': 'उड़ गईं',
  'fade away': 'छिप गए',
  'drive away': 'चली गईं',
  pop: 'फूट गए',
  'run away': 'भाग गए',
};

const thing = (word: string): string => THINGS[word.toLowerCase()] ?? word;

/** Feminine nouns take कितनी and बचीं; the rest कितने and बचे */
const FEMININE = new Set(['fish', 'ducks', 'duck', 'cars', 'car', 'objects']);
const howMany = (word: string): string => (FEMININE.has(word.toLowerCase()) ? 'कितनी' : 'कितने');
const left = (word: string): string => (FEMININE.has(word.toLowerCase()) ? 'बचीं' : 'बचे');

type Rule = [RegExp, (m: RegExpExecArray) => string];

const RULES: Rule[] = [
  [/^There are (\d+) (\w+)\. (\d+) more come\. How many (\w+) now\?$/i, (m) => `${m[1]} ${thing(m[2])} हैं। ${m[3]} और आते हैं। अब ${howMany(m[4])} ${thing(m[4])} हैं?`],
  [/^There are (\d+) (\w+)\. (\d+) ([a-z ]+?)\. How many (\w+) are left\?$/i, (m) => `${m[1]} ${thing(m[2])} हैं। ${m[3]} ${LEAVE[m[4].toLowerCase()] ?? 'चले गए'}। ${howMany(m[5])} ${thing(m[5])} ${left(m[5])}?`],
  [/^How many (\w+) altogether\?$/i, (m) => `कुल ${howMany(m[1])} ${thing(m[1])} हैं?`],
  [/^How many (\w+)\?$/i, (m) => `${howMany(m[1])} ${thing(m[1])} हैं?`],
  [/^Count the objects: How many are there\?$/i, () => 'गिनो, कितनी चीज़ें हैं?'],
  [/^What is (\d+) \+ (\d+)\?$/, (m) => `${m[1]} जमा ${m[2]} कितना होता है?`],
  [/^What is (\d+) [−-] (\d+)\?$/, (m) => `${m[1]} घटा ${m[2]} कितना होता है?`],
  [/^Are there (more|fewer) (\w+) or (\w+)\? Answer: \w+ or \w+\.$/i, (m) => `${thing(m[2])} ${m[1].toLowerCase() === 'more' ? 'ज़्यादा' : 'कम'} हैं या ${thing(m[3])}?`],
  [/^Is (\d+) less than, equal to, or greater than (\d+)\?.*$/i, (m) => `${m[1]}, ${m[2]} से कम है, बराबर है, या ज़्यादा है?`],
  [/^Which number is (greater|bigger|larger): (\d+) or (\d+)\?$/i, (m) => `${m[2]} और ${m[3]} में कौन सी संख्या बड़ी है?`],
  [/^Which number is (smaller|less): (\d+) or (\d+)\?$/i, (m) => `${m[2]} और ${m[3]} में कौन सी संख्या छोटी है?`],
  [/^Fill in the missing number: (.+)$/i, (m) => `खाली जगह में कौन सी संख्या आएगी? ${m[1].replace(/\bblank\b/g, 'खाली')}`],
  [/^(?:Write the number that comes|What number comes) just after (\d+)[.?]$/i, (m) => `${m[1]} के ठीक बाद कौन सी संख्या आती है?`],
  [/^(?:Write the number that comes|What number comes) just before (\d+)[.?]$/i, (m) => `${m[1]} से ठीक पहले कौन सी संख्या आती है?`],
  [/^How many corners does a (\w+) have\?$/i, (m) => `${SHAPES[m[1].toLowerCase()] ?? m[1]} के कितने कोने होते हैं?`],
  [/^How many sides does a (\w+) have\?$/i, (m) => `${SHAPES[m[1].toLowerCase()] ?? m[1]} की कितनी भुजाएँ होती हैं?`],
  [/^Write "([a-z-]+)" as a number\.$/i, (m) => `"${m[1]}" को अंकों में लिखो।`],
  [/^Write the digit for the word: "([a-z-]+)"$/i, (m) => `"${m[1]}" के लिए अंक लिखो।`],
  [/^Write the number word for the digit: (\d+)$/i, (m) => `${m[1]} का नाम चुनो।`],
  [/^How many is "([a-z-]+)"\?$/i, (m) => `"${m[1]}" कितना होता है?`],
  [/^Count by (\d+)s — fill in the blank: (.+)$/i, (m) => `${m[1]}-${m[1]} करके गिनो, खाली जगह भरो: ${m[2].replace(/\bblank\b/g, 'खाली')}`],
  [/^Put these numbers in order from smallest to largest: (.+)$/i, (m) => `इन संख्याओं को छोटी से बड़ी के क्रम में लगाओ: ${m[1]}`],
];

/** The question as a Hindi-speaking teacher would say it, or null when there is no Hindi version */
export function hindiQuestionSpeech(prompt: string): string | null {
  const text = questionSpeech(prompt);
  for (const [pattern, say] of RULES) {
    const match = pattern.exec(text);
    if (match) return say(match);
  }
  return null;
}
