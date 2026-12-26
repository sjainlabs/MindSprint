import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { EraseChildModalComponent } from './erase-child-modal.component';
import { LearningApiService } from '../services/learning-api.service';

describe("Delete all of a child's data", () => {
  const setup = (erase = vi.fn(async () => undefined)) => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: LearningApiService, useValue: { eraseStudent: erase } }] });
    const fixture = TestBed.createComponent(EraseChildModalComponent);
    fixture.componentRef.setInput('child', { id: 'mia', name: 'Mia Shah' });
    const done: string[] = [];
    fixture.componentInstance.erased.subscribe(() => done.push('erased'));
    fixture.componentInstance.closed.subscribe(() => done.push('closed'));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const type = (text: string) => { const input = el.querySelector('input') as HTMLInputElement; input.value = text; input.dispatchEvent(new Event('input')); fixture.detectChanges(); };
    const button = () => el.querySelector('.delete') as HTMLButtonElement;
    return { fixture, el, type, button, erase, done };
  };

  it('says plainly what goes, that it cannot be undone, and offers Remove child instead', () => {
    const text = setup().el.textContent ?? '';
    for (const words of ['permanently deletes', 'every worksheet, test, answer', "can't be undone", 'Remove child']) expect(text).toContain(words);
  });

  it("stays off until the parent types the child's full name, in any letter case", () => {
    const { type, button } = setup();
    expect(button().disabled).toBe(true);
    type('Mia');
    expect(button().disabled).toBe(true);
    type('  mia shah ');
    expect(button().disabled).toBe(false);
  });

  it('deletes and tells the dashboard once it is done', async () => {
    const { fixture, type, button, erase, done } = setup();
    type('Mia Shah');
    button().click();
    await fixture.whenStable();
    expect(erase).toHaveBeenCalledWith('mia', 'Mia Shah');
    expect(done).toEqual(['erased']);
  });

  it("shows the server's reason and keeps the dialog open if it fails", async () => {
    const { fixture, el, type, button, done } = setup(vi.fn(async () => { throw new Error('Type Mia Shah exactly to confirm.'); }));
    type('Mia Shah');
    button().click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.error')?.textContent).toContain('Type Mia Shah exactly');
    expect(done).toEqual([]);
  });
});
