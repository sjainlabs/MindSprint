import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../services/language.service';
import { bestVoice, forHindiSpeech, forSpeech, ReadAloudService, spokenText, voiceScore } from './read-aloud.component';

describe('read aloud in the page language', () => {
  let spoken: SpeechSynthesisUtterance[];
  let voices: Array<Partial<SpeechSynthesisVoice>>;

  function service(language: 'en' | 'hi') {
    spoken = [];
    (window as unknown as { speechSynthesis: unknown }).speechSynthesis = {
      speak: (u: SpeechSynthesisUtterance) => spoken.push(u),
      cancel: () => undefined,
      getVoices: () => voices,
    };
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
      voice: unknown = null;
      lang = '';
      rate = 1;
      onend: unknown = null;
      onerror: unknown = null;
      constructor(public text: string) {}
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: LanguageService, useValue: { current: language } }] });
    return TestBed.inject(ReadAloudService);
  }

  /** What Google's translator leaves on screen for "Add 1/2 and ₹5" */
  function shownInHindi(): HTMLElement {
    const el = document.createElement('p');
    el.innerHTML = '<font>जोड़ें </font><span class="mt-frac-wrap"><span class="mt-sr">1/2</span><span aria-hidden="true">1 2</span></span><font> और ₹5</font><app-read-aloud><button>🔊</button></app-read-aloud>';
    return el;
  }

  beforeEach(() => {
    voices = [{ lang: 'en-US', name: 'Samantha' }, { lang: 'hi-IN', name: 'Lekha' }];
  });

  it('reads the Hindi on screen with a Hindi voice when Hindi is picked', () => {
    service('hi').speak('a', 'Add 1/2 and ₹5', [shownInHindi()]);
    expect(spoken[0].text).toBe('जोड़ें 1 बटा 2 और 5 रुपये');
    expect(spoken[0].lang).toBe('hi-IN');
    expect(spoken[0].voice).toMatchObject({ name: 'Lekha' });
  });

  it('reads the English as before when English is picked', () => {
    service('en').speak('a', 'Add 1/2 and ₹5', [shownInHindi()]);
    expect(spoken[0].text).toContain('1 over 2');
    expect(spoken[0].text).toContain('5 rupees');
    expect(spoken[0].voice).toMatchObject({ name: 'Samantha' });
  });

  it('falls back to English on a device with no Hindi voice', () => {
    voices = [{ lang: 'en-GB', name: 'Daniel' }];
    service('hi').speak('a', 'Add 1/2', [shownInHindi()]);
    expect(spoken[0].text).toContain('1 over 2');
    expect(spoken[0].voice).toMatchObject({ name: 'Daniel' });
  });

  it('reads the English when there is nothing on screen to read', () => {
    service('hi').speak('a', 'Add 1/2', []);
    expect(spoken[0].text).toContain('1 over 2');
  });

  it('picks the most natural English voice, never a robotic one', () => {
    const v = (name: string, lang = 'en-US') => ({ name, lang, localService: true }) as SpeechSynthesisVoice;
    // macOS: Fred is the old robot voice; Samantha sounds like a person
    expect(bestVoice([v('Fred'), v('Zarvox'), v('Samantha'), v('Albert')], 'en')?.name).toBe('Samantha');
    // Edge: its neural "Natural" voices beat the older desktop ones
    expect(bestVoice([v('Microsoft David - English (United States)'), v('Microsoft Aria Online (Natural) - English (United States)')], 'en')?.name)
      .toBe('Microsoft Aria Online (Natural) - English (United States)');
    // Chrome: Google's voice beats eSpeak
    expect(bestVoice([v('espeak English'), v('Google US English')], 'en')?.name).toBe('Google US English');
    // Never a Hindi voice for English, and none at all when the device has no English
    expect(bestVoice([v('Lekha', 'hi-IN'), v('Fred')], 'en')?.name).toBe('Fred');
    expect(bestVoice([v('Lekha', 'hi-IN')], 'en')).toBeNull();
    expect(bestVoice([v('Microsoft Kalpana', 'hi-IN'), v('Microsoft Swara Online (Natural) - Hindi (India)', 'hi-IN')], 'hi')?.name)
      .toBe('Microsoft Swara Online (Natural) - Hindi (India)');
    expect(voiceScore(v('Samantha (Enhanced)'))).toBeGreaterThan(voiceScore(v('Samantha')));
  });

  it('says maths symbols in Hindi', () => {
    expect(forHindiSpeech('3 × 4 = 12')).toBe('3 गुणा 4 बराबर 12');
    expect(forHindiSpeech('10 − 3 + 2')).toBe('10 घटा 3 जमा 2');
    expect(forHindiSpeech('25% of 80 ÷ 2')).toBe('25 प्रतिशत of 80 भाग 2');
    expect(forHindiSpeech('5² and √9')).toBe('5 का वर्ग and वर्गमूल 9');
    expect(forHindiSpeech('$3 coin')).toBe('3 डॉलर coin');
    expect(forSpeech('$3.50')).toBe('3.50 dollars');
  });

  it('keeps image labels and leaves out drawn-only parts', () => {
    const el = document.createElement('div');
    el.innerHTML = 'गिनें <span role="img" aria-label="7 बिंदु"><svg aria-hidden="true"></svg></span>';
    expect(spokenText(el)).toBe('गिनें 7 बिंदु');
  });
});
