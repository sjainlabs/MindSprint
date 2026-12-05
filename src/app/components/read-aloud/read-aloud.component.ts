import { Component, Injectable, Input, OnDestroy, computed, inject, signal } from '@angular/core';
import { LanguageService } from '../../services/language.service';
import { SpeechSupportService } from '../../shared/speech-support.service';

/** Wraps the browser's speech synthesis so only one thing is read at a time. */
@Injectable({ providedIn: 'root' })
export class ReadAloudService {
  private readonly language = inject(LanguageService);
  private readonly support = inject(SpeechSupportService);
  readonly supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  readonly speakingId = signal<string | null>(null);

  constructor() {
    // Chrome loads its voice list a moment after it is first asked for, so ask early
    if (this.supported) window.speechSynthesis.getVoices();
  }

  /**
   * Reads `text` aloud. With Hindi picked, it reads the Hindi on screen instead: `shown` are the
   * elements holding this text, which Google's translator has already put into Hindi. Devices with
   * no Hindi voice read the English, which is better than an English voice stumbling over Hindi.
   * Either way it uses the most natural-sounding voice the device has, not the default.
   */
  speak(id: string, text: string, shown: readonly HTMLElement[] = []): void {
    if (!this.supported) return;
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const hindiVoice = this.language.current === 'hi' ? bestVoice(voices, 'hi') : null;
    const hindiText = hindiVoice ? shown.map(spokenText).filter(Boolean).join('। ') : '';
    const voice = hindiText ? hindiVoice : bestVoice(voices, 'en');
    const utterance = new SpeechSynthesisUtterance(hindiText ? forHindiSpeech(hindiText) : forSpeech(text));
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.rate = this.support.rate(); // a little slower for young listeners, slower still when asked
    utterance.onend = utterance.onerror = () => {
      if (this.speakingId() === id) this.speakingId.set(null);
    };
    this.speakingId.set(id);
    window.speechSynthesis.speak(utterance);
  }

  /**
   * A question: in Hindi when Hindi is picked, there is a Hindi version and the device has a Hindi
   * voice; otherwise the English as written.
   */
  speakQuestion(id: string, english: string, hindi: string | null): void {
    if (!this.supported) return;
    const hindiVoice = this.language.current === 'hi' && hindi ? bestVoice(window.speechSynthesis.getVoices(), 'hi') : null;
    if (!hindi || !hindiVoice) {
      this.speak(id, english);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(forHindiSpeech(hindi));
    utterance.voice = hindiVoice;
    utterance.lang = hindiVoice.lang;
    utterance.rate = this.support.rate();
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

}

/** Novelty and old robotic voices that ship with some systems (mostly macOS and eSpeak) */
const ROBOTIC = /\b(fred|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|kathy|princess|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|espeak)\b/i;
/** Voices that sound close to a person: Microsoft's neural ones, Apple's premium ones, Google's */
const NATURAL = /natural|neural|premium|enhanced|siri/i;
/** Good everyday voices by name, on Apple, Windows and Android */
const PLEASANT = /\b(samantha|ava|allison|susan|zoe|karen|daniel|serena|kate|moira|tessa|rishi|veena|aria|jenny|guy|libby|sonia|neerja|prabhat|swara|madhur|lekha|kiyara)\b/i;

/** How natural a voice should sound; higher is better */
export function voiceScore(voice: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>, preferredLang = ''): number {
  const name = voice.name;
  let score = 0;
  if (ROBOTIC.test(name)) score -= 100;
  if (NATURAL.test(name)) score += 100;
  if (/online/i.test(name)) score += 50; // Edge's cloud voices
  if (/^google/i.test(name)) score += 60; // Chrome's cloud voices
  if (PLEASANT.test(name)) score += 40;
  if (preferredLang && voice.lang.toLowerCase().replace('_', '-') === preferredLang.toLowerCase()) score += 10;
  return score;
}

/** The most natural voice for a language ('en' or 'hi'), or null when the device has none */
export function bestVoice(voices: readonly SpeechSynthesisVoice[], language: 'en' | 'hi'): SpeechSynthesisVoice | null {
  const own = voices.filter((voice) => voice.lang.toLowerCase().startsWith(language));
  if (!own.length) return null;
  // Prefer the reader's own English (en-IN, en-GB…) when it sounds as good, else US English
  const browser = typeof navigator !== 'undefined' ? navigator.language : '';
  const preferred = language === 'hi' ? 'hi-IN' : browser.toLowerCase().startsWith('en-') ? browser : 'en-US';
  return [...own].sort((a, b) => voiceScore(b, preferred) - voiceScore(a, preferred))[0];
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
