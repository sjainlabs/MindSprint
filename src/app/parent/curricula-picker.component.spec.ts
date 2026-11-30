import { TestBed } from '@angular/core/testing';
import { curriculaText, fitsCurricula, normaliseCurricula, type Curriculum } from '../shared/curricula';
import { CurriculaPickerComponent } from './curricula-picker.component';

describe('CurriculaPickerComponent', () => {
  function setup(value: Curriculum[]) {
    TestBed.configureTestingModule({ imports: [CurriculaPickerComponent] });
    const fixture = TestBed.createComponent(CurriculaPickerComponent);
    fixture.componentRef.setInput('value', value);
    const emitted: Curriculum[][] = [];
    fixture.componentInstance.valueChange.subscribe((next) => emitted.push(next));
    fixture.detectChanges();
    const boxes = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    return { fixture, boxes, emitted };
  }

  it('lets a parent add the second country, and keeps at least one ticked', () => {
    const { boxes, emitted } = setup(['us']);
    expect(boxes.map((box) => box.checked)).toEqual([false, true]);
    expect(boxes[1].disabled).toBe(true); // the only ticked one can't be unticked

    boxes[0].dispatchEvent(new Event('change'));
    expect(emitted.at(-1)).toEqual(['india', 'us']);
  });

  it('unticks one of two', () => {
    const { boxes, emitted } = setup(['india', 'us']);
    boxes[0].dispatchEvent(new Event('change'));
    expect(emitted.at(-1)).toEqual(['us']);
  });
});

describe('curricula helpers', () => {
  it('shows shared topics to everyone and country topics to that country', () => {
    expect(fitsCurricula({}, ['us'])).toBe(true);
    expect(fitsCurricula({ curriculum: 'india' }, ['us'])).toBe(false);
    expect(fitsCurricula({ curriculum: 'india' }, ['india', 'us'])).toBe(true);
    expect(fitsCurricula({ curriculum: 'us' }, [])).toBe(true);
    expect(normaliseCurricula(['us', 'x', 'india'])).toEqual(['india', 'us']);
    expect(curriculaText([])).toBe('India and US');
    expect(curriculaText(['us'])).toBe('US');
  });
});
