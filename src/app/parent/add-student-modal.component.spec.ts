import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AddStudentModalComponent, type AddStudentPayload } from './add-student-modal.component';
import { CONSENT_VERSION } from '../shared/parental-consent';

describe('Add child: parental consent', () => {
  const setup = () => {
    const fixture = TestBed.createComponent(AddStudentModalComponent);
    const form = fixture.componentInstance;
    const sent: AddStudentPayload[] = [];
    form.saved.subscribe((payload) => sent.push(payload));
    form.childName = 'Zoe';
    form.grade = '2';
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const create = () => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Create')) as HTMLButtonElement;
    return { fixture, form, sent, el, create };
  };

  it('keeps Create off until the parent ticks the box, and names the child in the wording', async () => {
    const { fixture, form, el, create } = setup();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.consent')?.textContent).toContain("I am Zoe's parent or guardian");
    expect(create().disabled).toBe(true);
    // Tick it the way a parent does
    (el.querySelector('.consent input') as HTMLInputElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(form.agreed).toBe(true);
    expect(create().disabled).toBe(false);
  });

  it('sends nothing without the tick, and sends the agreement with the version once ticked', () => {
    const { form, sent } = setup();
    form.submit();
    expect(sent).toEqual([]);
    form.agreed = true;
    form.submit();
    expect(sent[0].consent).toEqual({ agreed: true, version: CONSENT_VERSION });
  });

  it('says plainly what is kept, why, and who else sees it', () => {
    const text = setup().el.querySelector('.what-we-keep')?.textContent ?? '';
    for (const words of ['No ads', 'never sell', 'Google Firebase', 'Supabase', 'Render', 'AI assistant', 'remove']) expect(text).toContain(words);
  });
});
