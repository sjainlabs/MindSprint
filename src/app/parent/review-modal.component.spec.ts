import { TestBed } from '@angular/core/testing';
import { ReviewService } from '../services/review.service';
import { ReviewModalComponent } from './review-modal.component';

describe('ReviewModalComponent', () => {
  async function setup(existing: unknown = null) {
    const api = {
      mine: vi.fn().mockResolvedValue(existing),
      save: vi.fn().mockResolvedValue({}),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.configureTestingModule({ imports: [ReviewModalComponent], providers: [{ provide: ReviewService, useValue: api }] });
    const fixture = TestBed.createComponent(ReviewModalComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const sendButton = () => [...el.querySelectorAll('button')].find((b) => /review/i.test(b.textContent ?? '') && b.classList.contains('primary')) as HTMLButtonElement;
    return { fixture, el, api, sendButton };
  }

  it('needs a star rating before it can be sent', async () => {
    const { el, fixture, api, sendButton } = await setup();
    expect(sendButton().disabled).toBe(true);

    (el.querySelectorAll('input[type=radio]')[3] as HTMLInputElement).dispatchEvent(new Event('change'));
    const box = el.querySelector('textarea') as HTMLTextAreaElement;
    box.value = '  Daily challenge keeps her going.  ';
    box.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.textContent).toContain('Good');

    sendButton().click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.save).toHaveBeenCalledWith({ rating: 4, comment: 'Daily challenge keeps her going.', quoteOk: false });
    expect(el.textContent).toContain('Thank you!');
  });

  it('opens an earlier review for editing, and can remove it', async () => {
    const { el, fixture, api, sendButton } = await setup({ rating: 2, comment: 'Too hard', quoteOk: true, createdAt: '', updatedAt: '' });
    expect(sendButton().textContent).toContain('Update review');
    expect((el.querySelector('textarea') as HTMLTextAreaElement).value).toBe('Too hard');
    const emitted = vi.fn();
    fixture.componentInstance.closed.subscribe(emitted);

    ([...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Remove')) as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(api.remove).toHaveBeenCalled();
    expect(emitted).toHaveBeenCalled();
  });
});
