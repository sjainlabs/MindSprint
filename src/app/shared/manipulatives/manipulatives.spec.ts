import { TestBed } from '@angular/core/testing';
import { pickTool } from './pick-tool';
import { TenFrameComponent } from './ten-frame.component';
import { BaseTenComponent } from './base-ten.component';
import { NumberLineComponent } from './number-line.component';

describe('K–2 number tools', () => {
  beforeEach(() => localStorage.setItem('mindsprint.kidSounds.muted', '1'));
  afterEach(() => localStorage.removeItem('mindsprint.kidSounds.muted'));

  it('picks the tool that fits the question', () => {
    expect(pickTool('What is 7 + 5?')).toBe('ten-frame');
    expect(pickTool('What is 9 − 4?')).toBe('ten-frame');
    expect(pickTool('Write the number that comes just after 8.')).toBe('number-line');
    expect(pickTool('Fill in the missing number: 15, __, 17, 18')).toBe('number-line');
    expect(pickTool('What is 47 + 25?')).toBe('blocks');
    expect(pickTool('What is 350 + 120?')).toBeNull();
    expect(pickTool('Which shape has 3 sides?')).toBeNull();
    expect(pickTool('There are 2 ducks. 1 flies away. How many ducks are left?')).toBe('ten-frame');
    expect(pickTool('What is the name of a square?')).toBeNull();
  });

  it('ten frames fill in order, count each colour and spot a full ten', () => {
    const frame = TestBed.createComponent(TenFrameComponent).componentInstance;
    for (let i = 0; i < 7; i++) frame.add('red');
    for (let i = 0; i < 5; i++) frame.add('yellow');
    expect([frame.reds(), frame.yellows(), frame.total()]).toEqual([7, 5, 12]);
    expect(frame.frameFull(0)).toBe(true);
    expect(frame.frameFull(1)).toBe(false);
    frame.remove(0);
    expect(frame.total()).toBe(11);
    expect(frame.frameFull(0)).toBe(false);
  });

  it('base-ten blocks make a ten from ten ones, and borrow when taking one away', () => {
    const blocks = TestBed.createComponent(BaseTenComponent).componentInstance;
    blocks.addTen();
    for (let i = 0; i < 12; i++) blocks.addOne();
    expect([blocks.tens(), blocks.ones(), blocks.value()]).toEqual([1, 12, 22]);
    blocks.makeTen();
    expect([blocks.tens(), blocks.ones(), blocks.value()]).toEqual([2, 2, 22]);
    blocks.clear();
    blocks.addTen(); blocks.addTen(); blocks.addTen();
    blocks.takeOne();
    expect([blocks.tens(), blocks.ones(), blocks.value()]).toEqual([2, 9, 29]);
  });

  it('the number line hops on and back from where you start', () => {
    const line = TestBed.createComponent(NumberLineComponent).componentInstance;
    line.jump(8);
    line.hop(1); line.hop(1); line.hop(1);
    expect([line.at(), line.moved(), line.hops().length]).toEqual([11, 3, 3]);
    line.hop(-1);
    expect(line.at()).toBe(10);
    line.jump(0);
    line.hop(-1);
    expect(line.at()).toBe(0);
  });
});
