import { forSpeech } from '../../components/read-aloud/read-aloud.component';
import { kidChoices, questionSpeech, wantsNumber } from './kid-questions';
import { stageForGrade } from './young-learner.service';

/** Real Kindergarten questions, as the backend writes them */
const K = {
  compare: 'Is 6 less than, equal to, or greater than 9? Answer: less, equal, or greater.',
  greater: 'Which number is greater: 2 or 10?',
  smaller: 'Which number is smaller: 2 or 6?',
  word: 'Write the number word for the digit: 3',
  digit: 'Write the digit for the word: "eight"',
  writeNumber: 'Write "twenty-four" as a number.',
  dots: 'How many dots? ●●●●● ●●',
  stars: 'Count the objects: ★  How many ★ are there?',
  groups: 'Group A has ●●●●● and Group B has ●●. How many ● altogether?',
  sequence: 'Fill in the missing number: 1, 2, 3, __, 5',
  sides: 'How many sides does a triangle have?',
  after: 'Write the number that comes just after 7.',
  add: 'What is 1 + 7?',
  dice: 'How many dots altogether? ⚄ ⚂',
};

describe('Kindergarten questions: tap, don\'t type', () => {
  it('offers less / equal / greater as buttons with their signs', () => {
    expect(kidChoices(K.compare)).toEqual([
      { value: 'less', label: 'less', icon: '<' },
      { value: 'equal', label: 'equal', icon: '=' },
      { value: 'greater', label: 'greater', icon: '>' },
    ]);
  });

  it('offers the two numbers for "which is greater / smaller"', () => {
    expect(kidChoices(K.greater)?.map((c) => c.value)).toEqual(['2', '10']);
    expect(kidChoices(K.smaller)?.map((c) => c.value)).toEqual(['2', '6']);
  });

  it('offers four number words around the digit, the right one among them but not always first', () => {
    const three = kidChoices(K.word)!.map((c) => c.value);
    expect(three).toEqual(['two', 'three', 'four', 'five']);
    expect(kidChoices('Write the number word for the digit: 0')!.map((c) => c.value)).toEqual(['zero', 'one', 'two', 'three']);
    expect(kidChoices('Write the number word for the digit: 20')!.map((c) => c.value)).toContain('twenty');
    for (let n = 0; n <= 20; n += 1) {
      expect(kidChoices(`Write the number word for the digit: ${n}`)).toHaveLength(4);
    }
  });

  it('uses the number pad for every number answer, and keeps the keyboard for words', () => {
    for (const prompt of [K.digit, K.writeNumber, K.dots, K.stars, K.groups, K.sequence, K.sides, K.after, K.add, K.dice]) {
      expect({ prompt, choices: kidChoices(prompt), number: wantsNumber(prompt) }).toEqual({ prompt, choices: null, number: true });
    }
    expect(wantsNumber(K.compare)).toBe(false);
    expect(wantsNumber(K.word)).toBe(false);
    expect(wantsNumber('What shape has 3 sides?')).toBe(false);
  });

  it('reads questions the way a teacher would, without counting the pictures for the child', () => {
    expect(questionSpeech(K.dots)).toBe('How many dots?');
    expect(questionSpeech(K.stars)).toBe('Count the objects: How many are there?');
    expect(questionSpeech(K.dice)).toBe('How many dots altogether?');
    expect(questionSpeech(K.sequence)).toBe('Fill in the missing number: 1, 2, 3, blank, 5');
    expect(forSpeech(questionSpeech('What is 9 − 4 × 2?'))).toBe('What is 9  minus  4  times  2?');
  });
});

describe('who counts as a young learner', () => {
  it('is Kindergarten (can\'t read yet) and Grades 1–2 (still learning to)', () => {
    expect(stageForGrade(0)).toBe('pre-reader');
    expect(stageForGrade(1)).toBe('early-reader');
    expect(stageForGrade(2)).toBe('early-reader');
    expect(stageForGrade(3)).toBeNull();
    expect(stageForGrade(null)).toBeNull();
  });
});

describe('Kindergarten picture questions', () => {
  it('reads the story without the pictures', () => {
    expect(questionSpeech('There are 3 apples 🍎🍎🍎. 2 more come 🍎🍎. How many apples now?')).toBe('There are 3 apples. 2 more come. How many apples now?');
    expect(questionSpeech('What is 3 + 4? 🍎🍎🍎 + 🍎🍎🍎🍎')).toBe('What is 3 + 4?');
    expect(questionSpeech('How many ducks? 🦆🦆🦆🦆🦆 🦆🦆')).toBe('How many ducks?');
    expect(questionSpeech('Are there more apples or bananas? 🍎🍎🍎  🍌🍌 Answer: apples or bananas.')).toBe('Are there more apples or bananas? Answer: apples or bananas.');
    expect(questionSpeech('How many corners does a triangle have? 🔺')).toBe('How many corners does a triangle have?');
  });

  it('offers the named answers as picture buttons', () => {
    expect(kidChoices('Are there more apples or bananas? 🍎🍎🍎  🍌🍌 Answer: apples or bananas.')).toEqual([
      { value: 'apples', label: 'apples', icon: '🍎' },
      { value: 'bananas', label: 'bananas', icon: '🍌' },
    ]);
    expect(kidChoices('Which shape has 3 corners? Answer: circle, triangle or square.')?.map((c) => `${c.icon} ${c.value}`)).toEqual(['⚪ circle', '🔺 triangle', '🟦 square']);
  });

  it('offers three orders to pick from, one of them right', () => {
    const choices = kidChoices('Put these numbers in order from smallest to largest: 9, 2, 5')!.map((c) => c.value);
    expect(choices).toContain('2, 5, 9');
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
  });

  it('uses the number pad for counting pictures and picture sums', () => {
    for (const prompt of ['How many ducks? 🦆🦆🦆', 'What is 3 + 4? 🍎🍎🍎 + 🍎🍎🍎🍎', 'There are 5 fish 🐟🐟🐟🐟🐟. 2 swim away. How many fish are left?']) {
      expect({ prompt, n: wantsNumber(prompt) }).toEqual({ prompt, n: true });
    }
  });
});
