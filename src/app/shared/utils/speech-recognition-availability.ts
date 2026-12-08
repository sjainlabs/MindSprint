/**
 * Whether the browser's speech recognition can really work here. Several browsers have the
 * SpeechRecognition API but not the speech service behind it: Chromium (including on a Raspberry Pi),
 * Brave, Opera and Vivaldi on desktop all fail every attempt with a "network" error. Only Google
 * Chrome and Microsoft Edge on desktop ship with a service; phones use the system's recogniser.
 */

export interface NavigatorLike {
  userAgent?: string;
  userAgentData?: { brands?: Array<{ brand: string }>; mobile?: boolean; platform?: string } | null;
}

const NO_SERVICE_KEY = 'mindsprint.speech.noService';

/** True when this is a desktop browser built on Chromium that is neither Google Chrome nor Edge */
export function knownWithoutSpeechService(nav: NavigatorLike | undefined): boolean {
  if (!nav) return false;
  const ua = nav.userAgent ?? '';
  // Phones and tablets use the operating system's recogniser, whatever the browser
  if (nav.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/.test(ua)) return false;
  const brands = (nav.userAgentData?.brands ?? []).map((b) => b.brand);
  if (brands.length) {
    if (brands.some((b) => /Google Chrome|Microsoft Edge/.test(b))) return false;
    return brands.some((b) => /Chromium|Brave|Opera|Vivaldi/.test(b));
  }
  // No brand list (older or privacy-limited): fall back to the user-agent string
  if (/Edg\/|CrOS/.test(ua)) return false;
  return /Chromium\/|OPR\/|Vivaldi\/|Raspbian|\barmv7l\b|\baarch64\b/.test(ua) && /Chrome\//.test(ua);
}

/** A "network" error while the device is online means there is no speech service: remember it */
export function rememberNoSpeechService(): void {
  try {
    localStorage.setItem(NO_SERVICE_KEY, '1');
  } catch {
    // Hidden for this visit only
  }
}

export function rememberedNoSpeechService(): boolean {
  try {
    return localStorage.getItem(NO_SERVICE_KEY) === '1';
  } catch {
    return false;
  }
}
