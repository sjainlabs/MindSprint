import { hiddenByKeyboard } from './keyboard-visibility';

describe('keeping the answer box above the keyboard', () => {
  // A 1024 px tall iPad page with the keyboard covering the bottom 400 px
  const visible = { top: 0, height: 624 };

  it('scrolls when the box is behind the keyboard or right at its edge', () => {
    expect(hiddenByKeyboard({ top: 700, bottom: 760 }, visible)).toBe(true);
    expect(hiddenByKeyboard({ top: 560, bottom: 610 }, visible)).toBe(true);
  });

  it('leaves a box that is already in view alone', () => {
    expect(hiddenByKeyboard({ top: 300, bottom: 360 }, visible)).toBe(false);
  });

  it('scrolls a box that has gone above the visible part', () => {
    expect(hiddenByKeyboard({ top: 200, bottom: 260 }, { top: 250, height: 500 })).toBe(true);
  });
});
