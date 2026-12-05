import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SpeechSupportService } from './speech-support.service';

describe('SpeechSupportService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  it('is all off for a child nobody has set it for, so they keep the quick mic and usual voice', () => {
    localStorage.setItem('studentId', 'ria');
    const service = TestBed.inject(SpeechSupportService);
    expect(service.settings()).toEqual({ mic: true, takeMyTime: false, slowVoice: false });
    expect(service.rate()).toBe(0.9);
  });

  it("applies one child's settings to that child only", () => {
    localStorage.setItem('studentId', 'ria');
    const service = TestBed.inject(SpeechSupportService);
    service.apply('dev', { takeMyTime: true, slowVoice: true });
    expect(service.settings().takeMyTime).toBe(false);
    service.apply('ria', { slowVoice: true });
    expect(service.settings()).toEqual({ mic: true, takeMyTime: false, slowVoice: true });
    expect(service.rate()).toBe(0.7);
  });

  it('saves a change the child makes on their own record', () => {
    localStorage.setItem('studentId', 'ria');
    const service = TestBed.inject(SpeechSupportService);
    service.set('takeMyTime', true);
    const call = TestBed.inject(HttpTestingController).expectOne((r) => r.url.endsWith('/students/ria/speech'));
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual({ takeMyTime: true });
    call.flush({ speech: { mic: true, takeMyTime: true, slowVoice: false } });
    expect(JSON.parse(localStorage.getItem('mindsprint.speechSupport.ria')!).takeMyTime).toBe(true);
  });
});
