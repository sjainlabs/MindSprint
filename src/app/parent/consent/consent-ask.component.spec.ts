import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ConsentAskComponent, namesInWords } from './consent-ask.component';
import { LearningApiService } from '../../services/learning-api.service';
import { CONSENT_VERSION } from '../../shared/parental-consent';

describe('the one-time consent ask', () => {
  it('names the children the way a person would', () => {
    expect(namesInWords(['Mia'])).toBe('Mia');
    expect(namesInWords(['Mia', 'Zoe'])).toBe('Mia and Zoe');
    expect(namesInWords(['Mia', 'Zoe', 'Aarav'])).toBe('Mia, Zoe and Aarav');
  });

  const setup = (save = vi.fn(async () => undefined)) => {
    TestBed.configureTestingModule({ providers: [{ provide: LearningApiService, useValue: { saveParentalConsent: save } }] });
    const fixture = TestBed.createComponent(ConsentAskComponent);
    fixture.componentRef.setInput('children', [{ id: 'mia', name: 'Mia Shah' }, { id: 'zoe', name: 'Zoe' }]);
    const done: string[][] = [];
    fixture.componentInstance.confirmed.subscribe((ids) => done.push(ids));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = () => el.querySelector('.confirm') as HTMLButtonElement;
    return { fixture, el, button, save, done };
  };

  it('asks once for all the children, by first name, and keeps Confirm off until ticked', () => {
    const { el, button } = setup();
    expect(el.querySelector('.tick')?.textContent).toContain("I am Mia and Zoe's parent or guardian");
    expect(el.querySelector('.what-we-keep')).not.toBeNull();
    expect(button().disabled).toBe(true);
  });

  it('saves the agreement for every child and then lets the dashboard hide the card', async () => {
    const { fixture, el, button, save, done } = setup();
    (el.querySelector('.tick input') as HTMLInputElement).click();
    fixture.detectChanges();
    expect(button().disabled).toBe(false);
    button().click();
    await fixture.whenStable();
    expect(save).toHaveBeenCalledWith(['mia', 'zoe'], { agreed: true, version: CONSENT_VERSION });
    expect(done).toEqual([['mia', 'zoe']]);
  });

  it('says so if saving fails, and keeps the card', async () => {
    const { fixture, el, button, done } = setup(vi.fn(async () => { throw new Error('offline'); }));
    (el.querySelector('.tick input') as HTMLInputElement).click();
    fixture.detectChanges();
    button().click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.error')?.textContent).toContain('Please try again');
    expect(done).toEqual([]);
  });
});
