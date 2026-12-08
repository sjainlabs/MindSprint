import { Component, EventEmitter, Input, NgZone, OnDestroy, OnInit, Output, computed, inject, signal } from '@angular/core';
import { spokenToAnswer } from '../utils/spoken-answer';
import { SpeechSupportService } from '../speech-support.service';
import { YoungLearnerService } from '../young-learner/young-learner.service';
import { knownWithoutSpeechService, rememberNoSpeechService, rememberedNoSpeechService } from '../utils/speech-recognition-availability';

/* The Web Speech API isn't in the TypeScript DOM types yet */
interface SpeechAlternative { transcript: string }
interface SpeechResult extends ArrayLike<SpeechAlternative> { isFinal?: boolean }
interface SpeechResultEvent { results: ArrayLike<SpeechResult> }
interface SpeechErrorEvent { error: string }
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const recognitionCtor = (): SpeechRecognitionCtor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** English as the device speaks it, defaulting to Indian English */
const speechLang = (): string => {
  const lang = typeof navigator !== 'undefined' ? navigator.language : '';
  return lang?.toLowerCase().startsWith('en') ? lang : 'en-IN';
};

let nextTipId = 0;

/**
 * Mobile engines (iPhone Safari especially) often send only interim results and never a final one,
 * or keep listening after the student stops. So the answer is taken once speech pauses this long…
 */
const PAUSE_MS = 1200;
/** …and listening always stops after this long */
const MAX_LISTEN_MS = 10000;
/**
 * "Take my time", for children who stammer or speak slowly: a pause to find a word doesn't end the
 * answer; the child taps 🎤 when they've finished (or it stops after a minute).
 */
const PATIENT_PAUSE_MS = 4000;
const PATIENT_MAX_LISTEN_MS = 60000;

const ERRORS: Record<string, string> = {
  'not-allowed': 'Allow the microphone for this site to speak answers.',
  'service-not-allowed': 'Allow the microphone for this site to speak answers.',
  'no-speech': "Take your time. Tap 🎤 when you're ready, or type your answer.",
  'audio-capture': 'No microphone found.',
  network: 'Speech needs an internet connection.',
};

/** Shown once when the browser has speech recognition but no service behind it (Chromium on a Raspberry Pi) */
const NO_SERVICE = "Speaking answers doesn't work in this browser, so please type your answer.";

/**
 * Tap to say an answer instead of typing it. What was heard goes into the answer box (turned into
 * digits: "three quarters" → 3/4), so the student can check or fix it before moving on; nothing is
 * submitted by voice. Hidden in browsers without speech recognition (Firefox).
 */
@Component({
  selector: 'app-mic-button',
  standalone: true,
  template: `
    @if (supported() && support.settings().mic) {
      <div class="mic">
        <span class="mic-anchor">
          <button
            type="button"
            class="mic-btn"
            [class.listening]="listening()"
            [disabled]="disabled"
            [attr.aria-pressed]="listening()"
            [attr.aria-label]="listening() ? 'Stop listening' : 'Speak your answer'"
            [attr.aria-describedby]="tipId"
            (click)="toggle()"
          >🎤</button>
          @if (!listening()) {
            <span class="mic-tooltip" role="tooltip" [id]="tipId">{{ tip }}</span>
          }
        </span>
        <span class="mic-status" aria-live="polite">
          @if (listening()) {
            {{ heard() ? 'Hearing “' + heard() + '”…' : patient() ? 'Listening… take your time.' : 'Listening…' }}
            @if (patient()) { <span class="mic-done">Tap 🎤 when you've finished.</span> }
          }
          @else if (error()) { {{ error() }} }
          @else if (heard()) { Heard “{{ heard() }}” }
        </span>
        <!-- Offered when the mic seems to have stopped too soon -->
        @if (!listening() && !patient() && offerTime()) {
          <button type="button" class="mic-time" (click)="takeMyTime()">🐢 Give me more time to speak</button>
        }
      </div>
    } @else if (noServiceMessage()) {
      <span class="mic-status" role="status">{{ noServiceMessage() }}</span>
    }
  `,
  styles: [
    `
      .mic { display: flex; align-items: center; gap: 8px; min-width: 0; }
      .mic-btn {
        flex: none; width: 48px; height: 48px; border-radius: 50%;
        border: 2px solid #c7d2fe; background: #eef2ff; font-size: 1.35rem; cursor: pointer;
      }
      .mic-btn:hover:not(:disabled) { background: #e0e7ff; }
      .mic-btn:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .mic-btn:disabled { opacity: 0.5; cursor: not-allowed; }
      .mic-btn.listening { background: #fee2e2; border-color: #f87171; animation: pulse 1.2s ease-in-out infinite; }
      @keyframes pulse { 50% { box-shadow: 0 0 0 8px rgba(248, 113, 113, 0.2); } }
      @media (prefers-reduced-motion: reduce) { .mic-btn.listening { animation: none; } }
      .mic { flex-wrap: wrap; }
      .mic-status { font-size: 0.85rem; color: #475569; overflow-wrap: anywhere; }
      .mic-done { display: block; font-weight: 700; color: #3730a3; }
      .mic-time {
        border: 1px solid #c7d2fe; background: #fff; color: #3730a3; border-radius: 999px;
        padding: 6px 12px; font-size: 0.85rem; font-weight: 700; cursor: pointer; min-height: 36px;
      }
      .mic-time:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      /* Hover-only tooltip: shown to mouse users and on keyboard focus, never stuck open on touch */
      .mic-anchor { position: relative; display: inline-flex; }
      .mic-tooltip {
        position: absolute; left: calc(100% + 10px); top: 50%; z-index: 5;
        width: max-content; max-width: 220px; padding: 6px 10px; border-radius: 8px;
        background: #1e1b4b; color: #fff; font-size: 0.8rem; font-weight: 600; line-height: 1.3;
        pointer-events: none; opacity: 0; transform: translate(-4px, -50%); transition: opacity 0.15s, transform 0.15s;
      }
      .mic-tooltip::after {
        content: ''; position: absolute; right: 100%; top: 50%; margin-top: -6px;
        border: 6px solid transparent; border-right-color: #1e1b4b;
      }
      @media (hover: hover) {
        .mic-anchor:hover .mic-tooltip { opacity: 1; transform: translate(0, -50%); }
      }
      .mic-btn:focus-visible + .mic-tooltip { opacity: 1; transform: translate(0, -50%); }
      @media (prefers-reduced-motion: reduce) { .mic-tooltip { transition: none; } }
    `,
  ],
})
export class MicButtonComponent implements OnInit, OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly young = inject(YoungLearnerService);
  protected readonly support = inject(SpeechSupportService);

  @Input() disabled = false;
  /** The answer, already turned into digits and symbols */
  @Output() heardAnswer = new EventEmitter<string>();

  /** Hover tooltip for the button */
  readonly tip = 'Say your answer out loud instead of typing it';
  readonly tipId = `mic-tip-${nextTipId++}`;

  /**
   * Hidden in browsers without speech recognition (Firefox), and in those that have the API but no
   * speech service (Chromium on a Raspberry Pi, Brave, Opera, Vivaldi on desktop), so a child never
   * taps a mic that cannot work
   */
  readonly supported = signal(recognitionCtor() !== null && !knownWithoutSpeechService(typeof navigator === 'undefined' ? undefined : navigator as never) && !rememberedNoSpeechService());
  /** Said once, when the mic turns out not to work in this browser */
  readonly noServiceMessage = signal('');
  readonly listening = signal(false);
  readonly error = signal('');
  /** What the student said, as words, so they can see why the box changed */
  readonly heard = signal('');
  /** Waiting through pauses for a child who needs longer to speak */
  readonly patient = computed(() => this.support.settings().takeMyTime);
  /** Shows "Give me more time" after the mic stopped before hearing a number */
  readonly offerTime = signal(false);

  private recognition: SpeechRecognitionLike | null = null;
  /** Guesses for what was said so far, best first; used when listening ends */
  private pending: string[] = [];
  private committed = false;
  private pauseTimer: ReturnType<typeof setTimeout> | undefined;
  private maxTimer: ReturnType<typeof setTimeout> | undefined;

  ngOnInit(): void {
    // Brings this child's speaking help (asked once per child, shared with the read-aloud)
    void this.young.load();
  }

  toggle(): void {
    if (this.listening()) {
      this.recognition?.stop();
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = speechLang();
    // Interim results too: some mobile browsers never send a final one
    recognition.interimResults = true;
    // Patient mode keeps listening across pauses until the child taps 🎤 again
    recognition.continuous = this.patient();
    recognition.maxAlternatives = 3;
    // Speech callbacks fire outside Angular's zone
    recognition.onresult = (event) => this.zone.run(() => this.onResult(event));
    recognition.onerror = (event) => this.zone.run(() => {
      if (event.error === 'aborted') return;
      // Online but "network": the browser has no speech service. Say so once and stop offering the mic.
      if (event.error === 'network' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        rememberNoSpeechService();
        this.noServiceMessage.set(NO_SERVICE);
        this.supported.set(false);
        return;
      }
      this.error.set(ERRORS[event.error] ?? "Couldn't hear that. Try again, or type your answer.");
      if (event.error === 'no-speech') this.offerTime.set(true);
    });
    recognition.onend = () => this.zone.run(() => {
      this.clearTimers();
      this.commit();
      this.listening.set(false);
    });
    this.recognition = recognition;
    this.pending = [];
    this.committed = false;
    this.error.set('');
    this.heard.set('');
    this.offerTime.set(false);
    try {
      recognition.start();
      this.listening.set(true);
      this.maxTimer = setTimeout(() => this.zone.run(() => this.finish()), this.patient() ? PATIENT_MAX_LISTEN_MS : MAX_LISTEN_MS);
    } catch {
      this.error.set("Couldn't start the microphone. Try again.");
    }
  }

  private onResult(event: SpeechResultEvent): void {
    const results = Array.from({ length: event.results.length }, (_, i) => event.results[i]);
    if (!results.length) return;
    // One phrase: keep the engine's alternatives. Several: join the best guess of each.
    this.pending = results.length === 1
      ? Array.from({ length: results[0].length }, (_, i) => results[0][i]?.transcript ?? '').filter((t) => t.trim())
      : [results.map((r) => r[0]?.transcript ?? '').join(' ')];
    this.heard.set(this.pending[0] ?? '');
    if (results.every((r) => r.isFinal) && !this.patient()) {
      this.finish();
      return;
    }
    clearTimeout(this.pauseTimer);
    this.pauseTimer = setTimeout(() => this.zone.run(() => this.finish()), this.patient() ? PATIENT_PAUSE_MS : PAUSE_MS);
  }

  /** Puts the answer in the box and stops listening */
  private finish(): void {
    this.commit();
    this.clearTimers();
    try {
      this.recognition?.stop();
    } catch {
      // Already stopped
    }
    this.listening.set(false);
  }

  private commit(): void {
    if (this.committed || !this.pending.length) return;
    this.committed = true;
    // Prefer the first guess that reads as a number ("for" vs "4")
    const stutter = this.patient();
    const answers = this.pending.map((said) => ({ said, answer: spokenToAnswer(said, { stutter }) }));
    const best = answers.find((a) => /\d/.test(a.answer)) ?? answers[0];
    this.heard.set(best.said);
    if (best.answer) this.heardAnswer.emit(best.answer);
    // Heard something but no number: maybe cut off mid-word
    if (!/\d/.test(best.answer)) this.offerTime.set(true);
  }

  /** Turns on "Take my time" for this device, from the offer under the mic */
  takeMyTime(): void {
    this.support.set('takeMyTime', true);
    this.offerTime.set(false);
    this.error.set('');
  }

  private clearTimers(): void {
    clearTimeout(this.pauseTimer);
    clearTimeout(this.maxTimer);
  }

  ngOnDestroy(): void {
    this.clearTimers();
    this.recognition?.abort();
  }
}
