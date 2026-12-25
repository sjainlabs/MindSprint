import { pictureGroups, withoutPictures } from './kid-picture-board.component';

describe('Kindergarten picture board', () => {
  it('finds the groups to count, keeping rows of the same picture together', () => {
    expect(pictureGroups('How many puppies? 🐶🐶🐶🐶🐶 🐶🐶🐶🐶🐶')).toEqual([{ emoji: '🐶', count: 10, sign: '' }]);
    expect(pictureGroups('There are 2 fish 🐟🐟. 1 more comes 🐟. How many fish now?')).toEqual([
      { emoji: '🐟', count: 2, sign: '' },
      { emoji: '🐟', count: 1, sign: '+' },
    ]);
    expect(pictureGroups('What is 5 + 5? 🐶🐶🐶🐶🐶 + 🐶🐶🐶🐶🐶')).toEqual([
      { emoji: '🐶', count: 5, sign: '' },
      { emoji: '🐶', count: 5, sign: '+' },
    ]);
    expect(pictureGroups('Are there more stars or cars? ⭐⭐ 🚗🚗🚗🚗 Answer: stars or cars.')).toEqual([
      { emoji: '⭐', count: 2, sign: '' },
      { emoji: '🚗', count: 4, sign: '' },
    ]);
  });

  it('leaves out questions with nothing to count', () => {
    expect(pictureGroups('How many corners does a triangle have? 🔺')).toBeNull();
    expect(pictureGroups('How many dots altogether? ⚀ ⚅')).toBeNull();
    expect(pictureGroups('What is 6 + 1?')).toBeNull();
  });

  it('shows the words without the pictures', () => {
    expect(withoutPictures('There are 2 fish 🐟🐟. 1 more comes 🐟. How many fish now?')).toBe('There are 2 fish. 1 more comes. How many fish now?');
    expect(withoutPictures('How many puppies? 🐶🐶🐶🐶🐶 🐶🐶🐶🐶🐶')).toBe('How many puppies?');
  });
});
