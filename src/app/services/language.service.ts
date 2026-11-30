import { Injectable } from '@angular/core';

export type AppLanguage = 'en' | 'hi';

/** Google's translate widget reads this cookie: "/en/hi" shows the page in Hindi */
const COOKIE = 'googtrans';
const SCRIPT_ID = 'google-translate-script';
const HOST_ID = 'google_translate_element';

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: { translate?: { TranslateElement?: new (options: Record<string, unknown>, elementId: string) => unknown } };
  }
}

/**
 * A simple English ⇄ Hindi switch using Google's website translator. Machine translation, so the
 * wording is approximate. Google's script loads only after someone picks Hindi; English users never
 * load it. Text marked translate="no" (child names, questions and answers) is never sent to Google.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  readonly current: AppLanguage = readCookie() === '/en/hi' ? 'hi' : 'en';

  /** Call once at start-up: translates the page if Hindi was picked earlier */
  init(): void {
    if (this.current === 'hi') loadTranslator();
  }

  /** Saves the choice and reloads, which is how Google's translator switches language reliably */
  set(language: AppLanguage): void {
    if (language === this.current) return;
    if (language === 'hi') {
      document.cookie = `${COOKIE}=/en/hi; path=/; max-age=31536000; SameSite=Lax`;
    } else {
      clearCookie();
    }
    location.reload();
  }
}

function readCookie(): string {
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${COOKIE}=`));
  return match ? decodeURIComponent(match.slice(COOKIE.length + 1)) : '';
}

/** Google sets its own copy on the domain too; clear every one or the page stays in Hindi */
function clearCookie(): void {
  const expired = `${COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  const host = location.hostname;
  document.cookie = expired;
  document.cookie = `${expired}; domain=${host}`;
  document.cookie = `${expired}; domain=.${host}`;
  const parent = host.split('.').slice(-2).join('.');
  if (parent !== host) document.cookie = `${expired}; domain=.${parent}`;
}

function loadTranslator(): void {
  if (document.getElementById(SCRIPT_ID)) return;
  if (!document.getElementById(HOST_ID)) {
    const host = document.createElement('div');
    host.id = HOST_ID;
    host.hidden = true;
    document.body.appendChild(host);
  }
  window.googleTranslateElementInit = () => {
    const TranslateElement = window.google?.translate?.TranslateElement;
    if (TranslateElement) new TranslateElement({ pageLanguage: 'en', includedLanguages: 'hi', autoDisplay: false }, HOST_ID);
  };
  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  script.async = true;
  document.body.appendChild(script);
}
