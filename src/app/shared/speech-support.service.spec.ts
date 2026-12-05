import { TestBed } from '@angular/core/testing';
import { SpeechSupportService } from './speech-support.service';

describe('SpeechSupportService', () => {
  beforeEach(() => localStorage.removeItem('mindsprint.speechSupport'));

  it('starts with the mic on, normal pace and the usual voice', () => {
    const service = TestBed.inject(SpeechSupportService);
    expect(service.settings()).toEqual({ mic: true, takeMyTime: false, slowVoice: false });
    expect(service.rate()).toBe(0.9);
  });

  it('remembers changes on this device and slows the voice', () => {
    TestBed.inject(SpeechSupportService).set('slowVoice', true);
    TestBed.inject(SpeechSupportService).set('takeMyTime', true);
    expect(JSON.parse(localStorage.getItem('mindsprint.speechSupport')!)).toEqual({ mic: true, takeMyTime: true, slowVoice: true });
    expect(TestBed.inject(SpeechSupportService).rate()).toBe(0.7);
  });
});
