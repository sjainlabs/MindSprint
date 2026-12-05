import { Injectable, signal } from '@angular/core';

const KEY = 'mindsprint.speechSupport';

export interface SpeechSupport {
  /** Show the 🎤 so answers can be said instead of typed */
  mic: boolean;
  /**
   * For children who stammer, need time to find words or speak slowly: the mic waits through long
   * pauses and only stops when the child taps it (or after a minute), and repeated or broken-off
   * sounds ("f-f-four", "four four") count as one word.
   */
  takeMyTime: boolean;
  /** Questions and guides are read more slowly */
  slowVoice: boolean;
}

const DEFAULTS: SpeechSupport = { mic: true, takeMyTime: false, slowVoice: false };

/**
 * Speaking help for children with speech difficulties, kept on this device (the one the child uses).
 * Nothing a child says is ever marked: speech only fills the answer box, typing always works.
 */
@Injectable({ providedIn: 'root' })
export class SpeechSupportService {
  readonly settings = signal<SpeechSupport>(read());

  set<K extends keyof SpeechSupport>(key: K, value: SpeechSupport[K]): void {
    this.settings.update((current) => ({ ...current, [key]: value }));
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings()));
    } catch {
      // Not saved; it still applies for this visit
    }
  }

  /** How fast the read-aloud voice talks */
  rate(): number {
    return this.settings().slowVoice ? 0.7 : 0.9;
  }
}

function read(): SpeechSupport {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SpeechSupport>;
    return {
      mic: typeof saved.mic === 'boolean' ? saved.mic : DEFAULTS.mic,
      takeMyTime: typeof saved.takeMyTime === 'boolean' ? saved.takeMyTime : DEFAULTS.takeMyTime,
      slowVoice: typeof saved.slowVoice === 'boolean' ? saved.slowVoice : DEFAULTS.slowVoice,
    };
  } catch {
    return { ...DEFAULTS };
  }
}
