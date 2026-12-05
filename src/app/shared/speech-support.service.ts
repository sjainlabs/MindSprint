import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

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

/** Everything off: every child without speech difficulties keeps the quick mic and usual voice */
export const DEFAULT_SPEECH: SpeechSupport = { mic: true, takeMyTime: false, slowVoice: false };

const CACHE_PREFIX = 'mindsprint.speechSupport.';
const STUDENT_KEY = 'studentId';

export const normaliseSpeech = (value: unknown): SpeechSupport => {
  const given = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof SpeechSupport, unknown>>;
  const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  return {
    mic: flag(given.mic, DEFAULT_SPEECH.mic),
    takeMyTime: flag(given.takeMyTime, DEFAULT_SPEECH.takeMyTime),
    slowVoice: flag(given.slowVoice, DEFAULT_SPEECH.slowVoice),
  };
};

/**
 * Speaking help for the child using the app, saved on their own record so it follows them to any
 * device and a brother or sister on the same tablet keeps the usual settings. It arrives with the
 * child's grade (YoungLearnerService) and is kept on the device too, so it applies before that loads.
 * Nothing a child says is ever marked: speech only fills the answer box, typing always works.
 */
@Injectable({ providedIn: 'root' })
export class SpeechSupportService {
  private readonly http = inject(HttpClient);
  readonly settings = signal<SpeechSupport>(cached(activeStudent()));

  /** The child's settings from the server, for the active child */
  apply(studentId: string, speech: unknown): void {
    const settings = normaliseSpeech(speech);
    remember(studentId, settings);
    if (activeStudent() === studentId) this.settings.set(settings);
  }

  /** Changed by the child themself (the offer under the mic) */
  set<K extends keyof SpeechSupport>(key: K, value: SpeechSupport[K]): void {
    const studentId = activeStudent();
    this.settings.update((current) => ({ ...current, [key]: value }));
    if (!studentId) return;
    remember(studentId, this.settings());
    void this.saveFor(studentId, { [key]: value }).catch(() => undefined);
  }

  /** Saves on the child's record; a parent, linked teacher or the child may */
  async saveFor(studentId: string, changes: Partial<SpeechSupport>): Promise<SpeechSupport> {
    const { speech } = await firstValueFrom(
      this.http.put<{ speech: SpeechSupport }>(`${environment.apiUrl}/students/${encodeURIComponent(studentId)}/speech`, changes),
    );
    this.apply(studentId, speech);
    return normaliseSpeech(speech);
  }

  /** How fast the read-aloud voice talks */
  rate(): number {
    return this.settings().slowVoice ? 0.7 : 0.9;
  }
}

function activeStudent(): string | null {
  try {
    return localStorage.getItem(STUDENT_KEY);
  } catch {
    return null;
  }
}

function cached(studentId: string | null): SpeechSupport {
  if (!studentId) return { ...DEFAULT_SPEECH };
  try {
    return normaliseSpeech(JSON.parse(localStorage.getItem(CACHE_PREFIX + studentId) ?? '{}'));
  } catch {
    return { ...DEFAULT_SPEECH };
  }
}

function remember(studentId: string, settings: SpeechSupport): void {
  try {
    localStorage.setItem(CACHE_PREFIX + studentId, JSON.stringify(settings));
  } catch {
    // Not kept on the device; the server still has it
  }
}
