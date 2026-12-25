import { Injectable, signal } from '@angular/core';

const MUTE_KEY = 'mindsprint.kidSounds.muted';

/**
 * Small happy sounds for the K–2 games, made in the browser (no files to download): a pop for each
 * answer, a twinkle per star, a whoosh for the rocket launch and a cheer at the end. Off with one tap,
 * remembered on the device.
 */
@Injectable({ providedIn: 'root' })
export class KidSoundsService {
  readonly muted = signal(readMuted());
  private context: AudioContext | null = null;

  toggle(): void {
    this.muted.update((m) => !m);
    try {
      localStorage.setItem(MUTE_KEY, this.muted() ? '1' : '0');
    } catch {
      /* private mode: just for this visit */
    }
  }

  pop(): void {
    this.tone([[660, 0], [990, 0.07]], 0.12, 'triangle', 0.18);
  }

  twinkle(step = 0): void {
    const base = 880 * Math.pow(2, (step % 8) / 12);
    this.tone([[base, 0], [base * 1.5, 0.06]], 0.18, 'sine', 0.14);
  }

  whoosh(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.9);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.0);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.05);
  }

  cheer(): void {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone([[f, 0]], 0.22, 'triangle', 0.15), i * 110));
  }

  private tone(notes: Array<[number, number]>, length: number, type: OscillatorType, volume: number): void {
    const ctx = this.audio();
    if (!ctx) return;
    for (const [frequency, delay] of notes) {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + length + 0.02);
    }
  }

  private audio(): AudioContext | null {
    if (this.muted() || typeof window === 'undefined') return null;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    this.context ??= new Ctx();
    // Browsers start audio paused until the first tap; every sound here follows a tap
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}
