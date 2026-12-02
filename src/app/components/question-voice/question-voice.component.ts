import { Component, Input, OnDestroy, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { ReadAloudService } from '../read-aloud/read-aloud.component';
import { YoungLearnerService } from '../../shared/young-learner/young-learner.service';
import { questionSpeech } from '../../shared/young-learner/kid-questions';
import { LanguageService } from '../../services/language.service';

let nextId = 0;

/**
 * "Hear it" for young children (Kindergarten to Grade 2): reads each new question aloud on its own,
 * and again whenever the button is tapped. Shows nothing for older children.
 */
@Component({
  selector: 'app-question-voice',
  standalone: true,
  template: `
    @if (young.young() && speech.supported) {
      <div class="qv">
        <button
          type="button"
          class="qv-hear"
          [class.speaking]="speaking()"
          [attr.aria-pressed]="speaking()"
          (click)="toggle()"
        >
          <span aria-hidden="true">{{ speaking() ? '⏹️' : '🔊' }}</span>
          {{ speaking() ? 'Stop' : 'Hear it' }}
        </button>
        <label class="qv-auto">
          <input type="checkbox" [checked]="young.autoRead()" (change)="young.setAutoRead($any($event.target).checked)" />
          Read each question to me
        </label>
      </div>
    }
  `,
  styles: [
    `
      .qv { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 4px 0 8px; }
      .qv-hear {
        min-height: 48px; padding: 0 18px; border-radius: 999px; border: 2px solid #4338ca;
        background: #eef2ff; color: #3730a3; font-size: 1.1rem; font-weight: 700; cursor: pointer;
        display: inline-flex; align-items: center; gap: 8px;
      }
      .qv-hear.speaking { background: #4338ca; color: #fff; }
      .qv-hear:focus-visible { outline: 3px solid #f59e0b; outline-offset: 2px; }
      .qv-auto { font-size: 0.85rem; color: #64748b; display: inline-flex; align-items: center; gap: 6px; }
    `,
  ],
})
export class QuestionVoiceComponent implements OnInit, OnDestroy {
  protected readonly speech = inject(ReadAloudService);
  protected readonly young = inject(YoungLearnerService);
  private readonly language = inject(LanguageService);
  private readonly id = `qv-${nextId++}`;
  private readonly text = signal('');

  /** The question as written; symbols and counting pictures are turned into speech */
  @Input({ required: true }) set prompt(value: string) {
    this.text.set(value ?? '');
  }

  readonly speaking = computed(() => this.speech.speakingId() === this.id);

  constructor() {
    // A new question (or the child's grade arriving) reads it out once, if auto-read is on
    effect((onCleanup) => {
      const text = this.text();
      if (!text || !this.young.young() || !untracked(() => this.young.autoRead())) return;
      const timer = setTimeout(() => this.read(), 350);
      onCleanup(() => clearTimeout(timer));
    });
  }

  ngOnInit(): void {
    void this.young.load();
  }

  toggle(): void {
    if (this.speaking()) this.speech.stop();
    else this.read();
  }

  private read(): void {
    const prompt = this.text();
    if (this.language.current !== 'hi') {
      this.speech.speak(this.id, questionSpeech(prompt));
      return;
    }
    // In Hindi when the family picked Hindi and the question has a Hindi version (loaded only then)
    void import('../../shared/young-learner/kid-questions-hindi')
      .then(({ hindiQuestionSpeech }) => this.speech.speakQuestion(this.id, questionSpeech(prompt), hindiQuestionSpeech(prompt)))
      .catch(() => this.speech.speak(this.id, questionSpeech(prompt)));
  }

  ngOnDestroy(): void {
    if (this.speaking()) this.speech.stop();
  }
}
