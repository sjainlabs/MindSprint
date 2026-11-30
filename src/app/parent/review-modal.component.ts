import { Component, OnInit, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAX_REVIEW_LENGTH, ReviewService } from '../services/review.service';

const STAR_WORDS = ['', 'Poor', 'Not great', 'OK', 'Good', 'Love it'];

/**
 * A parent rates MindSprint and tells us what works and what doesn't. One review per parent,
 * which they can change or remove. Quoting it publicly needs their tick.
 */
@Component({
  selector: 'app-review-modal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="backdrop" (click)="closed.emit()">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="review-title" (click)="$event.stopPropagation()">
        <h2 id="review-title">Rate MindSprint-Math</h2>
        <p class="muted">You're one of our first families. Tell us what's working and what isn't, and we'll fix it.</p>

        @if (loading()) {
          <p class="muted" aria-busy="true">Loading…</p>
        } @else if (saved()) {
          <div class="done" role="status">
            <p><strong>Thank you!</strong> Your review is saved. You can change it any time from this menu.</p>
          </div>
          <button type="button" class="primary" (click)="closed.emit()">Close</button>
        } @else {
          <fieldset class="stars">
            <legend>Your rating</legend>
            @for (n of [1, 2, 3, 4, 5]; track n) {
              <label class="star" [class.on]="n <= rating()" [title]="starWord(n)">
                <input type="radio" name="rating" [value]="n" [checked]="rating() === n" (change)="rating.set(n)" />
                <span aria-hidden="true">★</span>
                <span class="sr-only">{{ n }} {{ n === 1 ? 'star' : 'stars' }}, {{ starWord(n) }}</span>
              </label>
            }
            <span class="word" aria-live="polite">{{ starWord(rating()) }}</span>
          </fieldset>

          <label class="field">
            <span>What do you and your child like, and what should we improve?</span>
            <textarea
              rows="5"
              [maxLength]="maxLength"
              [ngModel]="comment()"
              (ngModelChange)="comment.set($event)"
              placeholder="For example: the daily challenge keeps her going, but fractions sheets are too long."
            ></textarea>
            <span class="muted small count">{{ comment().length }} / {{ maxLength }}</span>
          </label>

          <label class="check">
            <input type="checkbox" [ngModel]="quoteOk()" (ngModelChange)="quoteOk.set($event)" />
            <span>MindSprint-Math may quote this review on its website, with my first name and my children's grades only.</span>
          </label>

          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

          <div class="actions">
            @if (hadReview()) {
              <button type="button" class="ghost danger" [disabled]="busy()" (click)="remove()">Remove my review</button>
            }
            <button type="button" class="ghost" (click)="closed.emit()">Cancel</button>
            <button type="button" class="primary" [disabled]="busy() || rating() === 0" (click)="save()">
              {{ busy() ? 'Saving…' : hadReview() ? 'Update review' : 'Send review' }}
            </button>
          </div>
        }
      </section>
    </div>
  `,
  styles: [
    `
      .backdrop { position: fixed; inset: 0; z-index: 50; background: rgba(15, 23, 42, 0.5); display: grid; place-items: center; padding: 16px; overflow-y: auto; }
      .modal { width: min(480px, 100%); box-sizing: border-box; background: #fff; border-radius: 16px; padding: 16px; display: grid; gap: 12px; max-height: calc(100vh - 32px); overflow-y: auto; }
      h2, p { margin: 0; }
      p { color: #334155; }
      .muted { color: #64748b; font-size: 0.9rem; }
      .small { font-size: 0.8rem; }
      .error { color: #b91c1c; }
      .stars { border: 0; padding: 0; margin: 0; display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
      .stars legend { font-weight: 700; color: #0f172a; margin-bottom: 4px; padding: 0; }
      .star { position: relative; cursor: pointer; font-size: 2rem; line-height: 1; color: #cbd5e1; padding: 4px; border-radius: 8px; }
      .star.on { color: #f59e0b; }
      .star input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
      .star:has(input:focus-visible) { outline: 3px solid #6366f1; outline-offset: 1px; }
      .word { margin-left: 8px; font-weight: 700; color: #475569; }
      .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
      .field { display: grid; gap: 6px; font-weight: 700; color: #0f172a; }
      textarea { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; font: inherit; font-weight: 400; resize: vertical; min-height: 110px; box-sizing: border-box; width: 100%; }
      .count { justify-self: end; font-weight: 400; }
      .check { display: flex; gap: 8px; align-items: flex-start; font-size: 0.9rem; color: #0f172a; }
      .check input { width: 18px; height: 18px; margin-top: 2px; flex: none; }
      .done { padding: 10px; border-radius: 12px; background: #ecfdf5; border: 1px solid #a7f3d0; }
      .actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
      button { border: 0; border-radius: 12px; padding: 10px 14px; font: inherit; font-weight: 700; background: #e2e8f0; color: #0f172a; cursor: pointer; min-height: 44px; }
      button:disabled { opacity: 0.6; cursor: not-allowed; }
      button:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .primary { background: #2563eb; color: #fff; }
      .ghost { background: #f1f5f9; }
      .danger { color: #b91c1c; margin-right: auto; }
    `,
  ],
})
export class ReviewModalComponent implements OnInit {
  private readonly api = inject(ReviewService);
  readonly closed = output<void>();

  readonly maxLength = MAX_REVIEW_LENGTH;
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');
  readonly hadReview = signal(false);
  readonly rating = signal(0);
  readonly comment = signal('');
  readonly quoteOk = signal(false);

  async ngOnInit(): Promise<void> {
    try {
      const review = await this.api.mine();
      if (review) {
        this.hadReview.set(true);
        this.rating.set(review.rating);
        this.comment.set(review.comment);
        this.quoteOk.set(review.quoteOk);
      }
    } catch {
      // Nothing saved yet, or offline: start with an empty form
    } finally {
      this.loading.set(false);
    }
  }

  starWord(n: number): string {
    return STAR_WORDS.at(n) ?? '';
  }

  async save(): Promise<void> {
    if (this.rating() === 0) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.save({ rating: this.rating(), comment: this.comment().trim(), quoteOk: this.quoteOk() });
      this.saved.set(true);
    } catch (err) {
      this.error.set((err as { message?: string })?.message || 'Could not save your review. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  async remove(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.remove();
      this.closed.emit();
    } catch (err) {
      this.error.set((err as { message?: string })?.message || 'Could not remove your review.');
    } finally {
      this.busy.set(false);
    }
  }
}
