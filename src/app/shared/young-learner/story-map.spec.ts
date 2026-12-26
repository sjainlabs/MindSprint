import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { friendAt, friendsFound, galaxyPlanets, PLANETS, storyProgress } from './story-map';
import { StoryMapComponent } from './story-map.component';
import { KidSoundsService } from './kid-sounds.service';

describe("Pip's space adventure: the story", () => {
  it('starts at the first planet with an empty rocket', () => {
    const p = storyProgress(0, 5);
    expect(p).toMatchObject({ galaxy: 1, reached: 0, target: 0, fuelPercent: 0, roundsToGo: 3 });
    expect(p.nextFriend.name).toBe('Bo the Bunny');
  });

  it('reaches a planet every three rounds: 15 questions in Kindergarten, 30 in Grades 1–2', () => {
    expect(storyProgress(14, 5).reached).toBe(0);
    expect(storyProgress(15, 5)).toMatchObject({ reached: 1, target: 1, fuelPercent: 0, roundsToGo: 3 });
    expect(storyProgress(29, 10)).toMatchObject({ reached: 0, roundsToGo: 1, fuelPercent: 97 });
    expect(storyProgress(30, 10).reached).toBe(1);
  });

  it('counts rounds left in whole rounds', () => {
    expect(storyProgress(1, 5).roundsToGo).toBe(3);
    expect(storyProgress(6, 5).roundsToGo).toBe(2);
    expect(storyProgress(11, 5).roundsToGo).toBe(1);
  });

  it('moves into galaxy 2 after ten planets, with new friends, and shiny old friends after that', () => {
    const p = storyProgress(10 * 15, 5);
    expect(p).toMatchObject({ galaxy: 2, reached: 10, target: 0 });
    expect(p.nextFriend.name).toBe('Fifi the Fox');
    expect(friendAt(20)).toMatchObject({ name: 'Bo the Bunny', shiny: true });
  });

  it('shows visited planets with their friends, the next one, and the rest ahead', () => {
    const states = galaxyPlanets(storyProgress(3 * 15 + 2, 5)).map((g) => g.state);
    expect(states.slice(0, 4)).toEqual(['visited', 'visited', 'visited', 'next']);
    expect(states.slice(4).every((s) => s === 'ahead')).toBe(true);
    expect(friendsFound(3).map((f) => f.emoji)).toEqual(['🐰', '🐻', '🐒']);
  });

  it('copes with nonsense counts', () => {
    expect(storyProgress(-4, 5).reached).toBe(0);
    expect(storyProgress(Number.NaN, 0).reached).toBe(0);
  });

  it('has ten made-up planets, each with two different friends', () => {
    expect(PLANETS).toHaveLength(10);
    const names = PLANETS.flatMap((p) => p.friends.map((f) => f.name));
    expect(new Set(names).size).toBe(20);
  });
});

describe('the story map on the K–2 home', () => {
  const sounds = { muted: () => true, cheer: () => undefined, pop: () => undefined };
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [{ provide: KidSoundsService, useValue: sounds }] });
  });

  const render = (answered: number | null) => {
    const fixture = TestBed.createComponent(StoryMapComponent);
    fixture.componentRef.setInput('questionsAnswered', answered);
    fixture.componentRef.setInput('roundSize', 5);
    fixture.componentRef.setInput('studentId', 'mia');
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };

  it('waits quietly until the fuel is known', () => {
    expect(render(null).el.querySelector('.story')).toBeNull();
  });

  it('tells the story the first time, then only the map', () => {
    const first = render(7);
    expect(first.el.querySelector('.moment')?.textContent).toContain("Pip's rocket runs on star fuel");
    (first.el.querySelector('.moment-go') as HTMLButtonElement).click();
    first.fixture.detectChanges();
    expect(first.el.querySelector('.moment')).toBeNull();
    expect(first.el.querySelector('.fuel-text')?.textContent).toContain('2 more rounds to Moon Base');
    expect(render(8).el.querySelector('.moment')).toBeNull();
  });

  it('celebrates landing on a new planet once, with the friend who lives there', () => {
    localStorage.setItem('mindsprint.story.mia', '0');
    const landed = render(16);
    expect(landed.el.querySelector('.moment')?.textContent).toContain('You landed on Moon Base! Say hi to Bo the Bunny!');
    (landed.el.querySelector('.moment-go') as HTMLButtonElement).click();
    expect(localStorage.getItem('mindsprint.story.mia')).toBe('1');
    expect(render(17).el.querySelector('.moment')).toBeNull();
  });

  it('marks the planet Pip is flying to, and lists friends found', () => {
    localStorage.setItem('mindsprint.story.mia', '2');
    const { el } = render(2 * 15 + 4);
    expect(el.querySelector('.stop.next')?.getAttribute('aria-label')).toContain('Jungle Planet: flying here now');
    expect(el.querySelectorAll('.stop.visited')).toHaveLength(2);
    expect(el.querySelector('.friends')?.textContent).toContain('🐰');
  });
});
