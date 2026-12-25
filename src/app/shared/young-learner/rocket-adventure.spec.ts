import { TestBed } from '@angular/core/testing';
import { RocketTrackComponent } from './rocket-track.component';
import { RocketLaunchComponent } from './rocket-launch.component';
import { KidSoundsService } from './kid-sounds.service';

describe('K–2 rocket adventure', () => {
  afterEach(() => localStorage.removeItem('mindsprint.kidSounds.muted'));

  it('moves the rocket one stop per answered question, and stops at the planet', () => {
    const fixture = TestBed.createComponent(RocketTrackComponent);
    fixture.componentRef.setInput('total', 5);
    fixture.componentRef.setInput('done', 2);
    expect(fixture.componentInstance.position()).toBe(40);
    fixture.componentRef.setInput('done', 9);
    expect(fixture.componentInstance.position()).toBe(100);
    expect(fixture.componentInstance.stops()).toEqual([20, 40, 60, 80, 100]);
  });

  it('cheers every result, most loudly for all right', () => {
    const fixture = TestBed.createComponent(RocketLaunchComponent);
    fixture.componentRef.setInput('total', 5);
    fixture.componentRef.setInput('right', 5);
    expect(fixture.componentInstance.message()).toContain('All right');
    fixture.componentRef.setInput('right', 1);
    expect(fixture.componentInstance.message()).toContain('Keep going');
  });

  it('remembers when sounds are turned off', () => {
    const sounds = TestBed.inject(KidSoundsService);
    expect(sounds.muted()).toBe(false);
    sounds.toggle();
    expect(localStorage.getItem('mindsprint.kidSounds.muted')).toBe('1');
    sounds.pop();
  });
});
