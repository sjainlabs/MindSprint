import { Component, Injectable, Input, OnDestroy, computed, inject, signal } from '@angular/core';
import { LanguageService } from '../../services/language.service';

/** Wraps the browser's speech synthesis so only one thing is read at a time. */
@Injectable({ providedIn: 'root' })
export class ReadAloudService {
  private readonly language = inject(LanguageService);
  readonly supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  readonly speakingId = signal<string | null>(null);

  /**
   * Reads `text` aloud. With Hindi picked, it reads the Hindi on screen instead: `shown` are the
   * elements holding this text, which Google's translator has already put into Hindi. Devices with
   * no Hindi voice read the English, which is better than an English voice stumbling over Hindi.
   */
  speak(id: string, text: string, shown: readonly HTMLElement[] = []): void {
    if (!this.supported) return;
    window.speechSynthesis.cancel();
    const hindiVoice = this.language.current === 'hi' ? this.hindiVoice() : null;
    const hindiText = hindiVoice ? shown.map(spokenText).filter(Boolean).join('। ') : '';
    const utterance = new SpeechSynthesisUtterance(hindiText ? forHindiSpeech(hindiText) : forSpeech(text));
    if (hindiText && hindiVoice) {
      utterance.voice = hindiVoice;
      utterance.lang = hindiVoice.lang || 'hi-IN';
    }
    utterance.rate = 0.9; // a little slower for young listeners
    utterance.onend = utterance.onerror = () => {
      if (this.speakingId() === id) this.speakingId.set(null);
    };
    this.speakingId.set(id);
    window.speechSynthesis.speak(utterance);
  }

  stop(): void {
    if (!this.supported) return;
    window.speechSynthesis.cancel();
    this.speakingId.set(null);
  }

  private hindiVoice(): SpeechSynthesisVoice | null {
    const voices = window.speechSynthesis.getVoices();
    return voices.find((voice) => voice.lang.toLowerCase().replace('_', '-') === 'hi-in')
      ?? voices.find((voice) => voice.lang.toLowerCase().startsWith('hi'))
      ?? null;
  }
}

/**
 * The text a reader would hear from an element: drawn-only parts (stacked fractions, icons, the
 * speaker button) are left out, screen-reader text (the fraction as "3/4") and image labels are kept.
 */
export function spokenText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"], app-read-aloud, button, script, style').forEach((node) => node.remove());
  copy.querySelectorAll('[role="img"][aria-label]').forEach((node) => node.replaceWith(` ${node.getAttribute('aria-label')} `));
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Say maths symbols the way a teacher would. */
export function forSpeech(text: string): string {
  return text
    .replace(/×/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/−/g, ' minus ')
    .replace(/√/g, ' square root of ')
    .replace(/²/g, ' squared ')
    .replace(/³/g, ' cubed ')
    .replace(/π/g, ' pi ')
    .replace(/≤/g, ' less than or equal to ')
    .replace(/≥/g, ' greater than or equal to ')
    .replace(/θ/g, ' theta ')
    .replace(/₹\s?(\d[\d,.]*)/g, '$1 rupees')
    .replace(/\$\s?(\d[\d,.]*)/g, '$1 dollars')
    .replace(/(\d+)\s*\/\s*(\d+)/g, '$1 over $2');
}

/** The same in Hindi, the way a teacher in India would say it */
export function forHindiSpeech(text: string): string {
  return text
    .replace(/₹\s?(\d[\d,.]*)/g, '$1 रुपये')
    .replace(/\$\s?(\d[\d,.]*)/g, '$1 डॉलर')
    .replace(/(\d+)\s*\/\s*(\d+)/g, '$1 बटा $2')
    .replace(/(\d)\s*%/g, '$1 प्रतिशत')
    .replace(/×/g, ' गुणा ')
    .replace(/÷/g, ' भाग ')
    .replace(/(\d)\s*[−-]\s*(?=\d)/g, '$1 घटा ')
    .replace(/−/g, ' घटा ')
    .replace(/(\d)\s*\+\s*(?=\d)/g, '$1 जमा ')
    .replace(/=/g, ' बराबर ')
    .replace(/√/g, ' वर्गमूल ')
    .replace(/²/g, ' का वर्ग ')
    .replace(/³/g, ' का घन ')
    .replace(/π/g, ' पाई ')
    .replace(/≤/g, ' से कम या बराबर ')
    .replace(/≥/g, ' से अधिक या बराबर ')
    .replace(/θ/g, ' थीटा ')
    .replace(/\s+/g, ' ')
    .trim();
}

let nextId = 0;

/** Speaker button that reads `text` aloud. Renders nothing on devices without text-to-speech. */
@Component({
  selector: 'app-read-aloud',
  standalone: true,
  template: `
    @if (speech.supported) {
      <button
        type="button"
        class="read-aloud"
        [class.speaking]="speaking()"
        [attr.aria-label]="speaking() ? 'Stop reading' : 'Read ' + label + ' aloud'"
        [attr.aria-pressed]="speaking()"
        (click)="toggle($event)"
      >
        <span aria-hidden="true">{{ speaking() ? '⏹️' : '🔊' }}</span>
      </button>
    }
  `,
  styles: [
    `
      .read-aloud {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: 2px solid currentColor;
        background: rgba(255, 255, 255, 0.85);
        color: #4338ca;
        font-size: 1.15rem;
        cursor: pointer;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .read-aloud:focus-visible { outline: 3px solid #f59e0b; outline-offset: 2px; }
      .read-aloud.speaking { background: #4338ca; color: #fff; border-color: #4338ca; }
    `,
  ],
})
export class ReadAloudComponent implements OnDestroy {
  protected readonly speech = inject(ReadAloudService);
  private readonly id = `ra-${nextId++}`;

  @Input({ required: true }) text = '';
  /** What is being read, for the button's accessible name, e.g. "the trick". */
  @Input() label = 'this';
  /** The element(s) showing this text on screen, read instead when the page is in Hindi */
  @Input() source: HTMLElement | readonly HTMLElement[] | null = null;

  readonly speaking = computed(() => this.speech.speakingId() === this.id);

  toggle(event: Event): void {
    event.stopPropagation();
    if (this.speaking()) this.speech.stop();
    else this.speech.speak(this.id, this.text, this.source ? ([] as HTMLElement[]).concat(this.source) : []);
  }

  ngOnDestroy(): void {
    if (this.speaking()) this.speech.stop();
  }
}
