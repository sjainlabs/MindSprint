import { hindiQuestionSpeech } from './kid-questions-hindi';

describe('Kindergarten questions read aloud in Hindi', () => {
  it('says each Kindergarten question pattern in Hindi, without the pictures', () => {
    expect(hindiQuestionSpeech('How many ducks? 🦆🦆🦆')).toBe('कितनी बत्तखें हैं?');
    expect(hindiQuestionSpeech('How many apples altogether? 🍎🍎  🍎')).toBe('कुल कितने सेब हैं?');
    expect(hindiQuestionSpeech('There are 3 apples 🍎🍎🍎. 2 more come 🍎🍎. How many apples now?')).toBe('3 सेब हैं। 2 और आते हैं। अब कितने सेब हैं?');
    expect(hindiQuestionSpeech('There are 5 fish 🐟🐟🐟🐟🐟. 2 swim away. How many fish are left?')).toBe('5 मछलियाँ हैं। 2 तैरकर चली गईं। कितनी मछलियाँ बचीं?');
    expect(hindiQuestionSpeech('What is 3 + 4? 🍎🍎🍎 + 🍎🍎🍎🍎')).toBe('3 जमा 4 कितना होता है?');
    expect(hindiQuestionSpeech('What is 8 − 5? 🎈🎈🎈🎈🎈 🎈🎈🎈')).toBe('8 घटा 5 कितना होता है?');
    expect(hindiQuestionSpeech('Are there more apples or bananas? 🍎🍎🍎  🍌🍌 Answer: apples or bananas.')).toBe('सेब ज़्यादा हैं या केले?');
    expect(hindiQuestionSpeech('Is 6 less than, equal to, or greater than 9? Answer: less, equal, or greater.')).toBe('6, 9 से कम है, बराबर है, या ज़्यादा है?');
    expect(hindiQuestionSpeech('Which number is greater: 2 or 10?')).toBe('2 और 10 में कौन सी संख्या बड़ी है?');
    expect(hindiQuestionSpeech('Fill in the missing number: 1, 2, 3, __, 5')).toBe('खाली जगह में कौन सी संख्या आएगी? 1, 2, 3, खाली, 5');
    expect(hindiQuestionSpeech('Write the number that comes just after 7.')).toBe('7 के ठीक बाद कौन सी संख्या आती है?');
    expect(hindiQuestionSpeech('How many corners does a triangle have? 🔺')).toBe('त्रिभुज के कितने कोने होते हैं?');
    expect(hindiQuestionSpeech('Write "twenty-four" as a number.')).toBe('"twenty-four" को अंकों में लिखो।');
  });

  it('leaves anything else to English', () => {
    expect(hindiQuestionSpeech('Solve 3x + 2 = 11')).toBeNull();
    expect(hindiQuestionSpeech('Which shape looks like a door? Answer: circle, triangle or square.')).toBeNull();
  });
});
