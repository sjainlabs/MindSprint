import { Component, ElementRef, Input, Output, EventEmitter, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PracticeWorksheetQuestion } from '../services/learning-api.service';
import { VerticalMultiplicationComponent } from '../vertical-multiplication-component/vertical-multiplication.component';
import { FormsModule } from '@angular/forms';
import { MathTextComponent } from '../components/math-text/math-text.component';
import { MicButtonComponent } from '../shared/components/mic-button.component';
import {
  HelperKey,
  inputSpecFor,
  joinMultiAnswer,
  splitMultiAnswer,
} from '../shared/utils/question-input';
import { columnLayout } from '../shared/utils/column-layout';
import { QuestionVoiceComponent } from '../components/question-voice/question-voice.component';
import { YoungLearnerService } from '../shared/young-learner/young-learner.service';
import { kidChoices, wantsNumber } from '../shared/young-learner/kid-questions';
import { QuestionVisualComponent } from '../shared/components/question-visual.component';

let nextId = 0;

@Component({
  selector: 'app-question-renderer',
  imports: [CommonModule, FormsModule, VerticalMultiplicationComponent, MathTextComponent, MicButtonComponent, QuestionVoiceComponent, QuestionVisualComponent],
  templateUrl: './question-renderer.component.html',
  // Kindergarten: big text, so the pictures are easy to count
  host: { '[class.kid]': 'young.preReader()' },
  styleUrl: './question-renderer.component.css',
})
export class QuestionRendererComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly questionSignal = signal<PracticeWorksheetQuestion | null>(null);
  protected readonly young = inject(YoungLearnerService);

  @Input({ required: true }) set question(value: PracticeWorksheetQuestion) {
    this.questionSignal.set(value);
  }
  get question(): PracticeWorksheetQuestion {
    return this.questionSignal()!;
  }

  @Input() answer: string | number | string[] = '';
  @Output() answerChange = new EventEmitter<string | number | string[]>();

  showHint = false;
  readonly uid = `qr-${nextId++}`;

  /**
   * The two numbers for a column multiplication: from the metadata, or read from the prompt
   * ("What is 91 × 8?"). Null when neither gives two numbers, so the question shows normally.
   */
  readonly columnNumbers = computed((): { top: number; bottom: number } | null => {
    const q = this.questionSignal();
    if (!q) return null;
    const meta = (q.metadata ?? {}) as Record<string, unknown>;
    const [top, bottom] = [Number(meta['top']), Number(meta['bottom'])];
    if (Number.isFinite(top) && Number.isFinite(bottom) && meta['top'] !== undefined && meta['bottom'] !== undefined) return { top, bottom };
    const rows = columnLayout(q.prompt ?? '')?.rows ?? [];
    if (rows.length !== 2 || rows[1].op !== '×') return null;
    const [a, b] = rows.map((r) => Number(r.value.replace(/,/g, '')));
    return Number.isFinite(a) && Number.isFinite(b) ? { top: a, bottom: b } : null;
  });

  /** The question's picture (clock, bar graph, number line), when it has one */
  readonly visual = computed(() => ((this.questionSignal()?.metadata ?? {}) as Record<string, unknown>)['visual'] ?? null);

  /** Kindergarten: big buttons for word answers ("less", "greater", "three"), so nothing is spelt */
  readonly tapChoices = computed(() => (this.young.preReader() ? kidChoices(this.questionSignal()?.prompt ?? '') : null));

  /** Kindergarten: the number pad for every number answer, not the phone keyboard */
  readonly tapNumber = computed(() => {
    const q = this.questionSignal();
    if (!q || !this.young.preReader() || this.tapChoices()) return false;
    const kind = this.spec().kind;
    return kind !== 'dots' && kind !== 'multi' && kind !== 'inequality' && !this.spec().helperKeys.length && wantsNumber(q.prompt ?? '');
  });

  /** Keyboard, helper keys and hint for this question, chosen from its prompt. */
  readonly spec = computed(() => inputSpecFor(this.questionSignal()?.prompt ?? ''));

  /** The input the helper keys type into (the last one focused). */
  private target: HTMLInputElement | null = null;

  get answerText(): string {
    return this.answer === null || this.answer === undefined ? '' : String(this.answer);
  }

  /* ---------------- Single input ---------------- */

  onInputEvent(e: Event) {
    const value = (e.target as HTMLInputElement)?.value ?? '';
    this.answerChange.emit(value);
  }

  /* ---------------- Multi-part (x = [ ], y = [ ]) ---------------- */

  parts(): string[] {
    return splitMultiAnswer(this.answerText, this.spec().variables.length);
  }

  onPartInput(index: number, e: Event) {
    const el = e.target as HTMLInputElement;
    // Commas separate the values, so they can't appear inside one.
    if (el.value.includes(',')) el.value = el.value.replace(/,/g, '');
    const values = this.parts();
    values[index] = el.value;
    this.answerChange.emit(joinMultiAnswer(values));
  }

  /* ---------------- Spoken answers ---------------- */

  /** A spoken answer, already in digits ("3/4", "3, -2"), fills the box the same way typing would. */
  onSpoken(answer: string) {
    const spec = this.spec();
    if (spec.kind === 'dots') {
      this.answerChange.emit(answer.replace(/\D/g, '').slice(0, 3));
    } else if (spec.kind === 'multi') {
      this.answerChange.emit(joinMultiAnswer(splitMultiAnswer(answer, spec.variables.length)));
    } else {
      this.answerChange.emit(answer);
    }
  }

  /* ---------------- Helper keys ---------------- */

  setTarget(el: HTMLInputElement) {
    this.target = el;
  }

  insertKey(key: HelperKey) {
    // The last focused box if it's still on screen, otherwise the first answer box.
    const el =
      this.target?.isConnected
        ? this.target
        : this.host.nativeElement.querySelector<HTMLInputElement>('input.answer-input');
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.value = el.value.slice(0, start) + key.insert + el.value.slice(end);
    const caret = start + key.insert.length;
    el.focus();
    el.setSelectionRange(caret, caret);
    // Let the normal input handler store the new value.
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /** Keeps the on-screen keyboard open when a helper key is tapped. */
  keepFocus(e: Event) {
    e.preventDefault();
  }

  /* ---------------- Counting pad ---------------- */

  readonly padKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  padPress(digit: string) {
    const next = (this.answerText + digit).replace(/^0+(?=\d)/, '').slice(0, 3);
    this.answerChange.emit(next);
  }

  padDelete() {
    this.answerChange.emit(this.answerText.slice(0, -1));
  }

  padClear() {
    this.answerChange.emit('');
  }
}
