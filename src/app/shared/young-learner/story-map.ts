/**
 * Pip's space adventure, the K–2 story map: every question a child answers is star fuel for Pip's rocket.
 * A planet is three rounds of fuel away (15 questions in Kindergarten, 30 in Grades 1–2), and on each planet
 * the child makes a space friend. Ten planets make a galaxy; the second galaxy has new friends, and after
 * that the friends come back shiny. Our own planets and characters, all made up.
 */

export interface SpaceFriend {
  emoji: string;
  name: string;
}

export interface Planet {
  name: string;
  emoji: string;
  /** Planet colours: light, dark */
  colors: [string, string];
  /** The friend met here in galaxy 1, and the one in galaxy 2 */
  friends: [SpaceFriend, SpaceFriend];
}

export const PLANETS: Planet[] = [
  { name: 'Moon Base', emoji: '🌙', colors: ['#e2e8f0', '#94a3b8'], friends: [{ emoji: '🐰', name: 'Bo the Bunny' }, { emoji: '🦊', name: 'Fifi the Fox' }] },
  { name: 'Candy Planet', emoji: '🍭', colors: ['#fbcfe8', '#ec4899'], friends: [{ emoji: '🐻', name: 'Coco the Bear' }, { emoji: '🐨', name: 'Kiki the Koala' }] },
  { name: 'Jungle Planet', emoji: '🌴', colors: ['#bbf7d0', '#16a34a'], friends: [{ emoji: '🐒', name: 'Milo the Monkey' }, { emoji: '🦜', name: 'Rio the Parrot' }] },
  { name: 'Ocean Planet', emoji: '🌊', colors: ['#bae6fd', '#0284c7'], friends: [{ emoji: '🐙', name: 'Ollie the Octopus' }, { emoji: '🐢', name: 'Tilly the Turtle' }] },
  { name: 'Ice Planet', emoji: '❄️', colors: ['#e0f2fe', '#38bdf8'], friends: [{ emoji: '🦭', name: 'Sami the Seal' }, { emoji: '⛄', name: 'Sunny the Snowman' }] },
  { name: 'Desert Planet', emoji: '🌵', colors: ['#fde68a', '#d97706'], friends: [{ emoji: '🐪', name: 'Cami the Camel' }, { emoji: '🦎', name: 'Lulu the Lizard' }] },
  { name: 'Volcano Planet', emoji: '🌋', colors: ['#fecaca', '#dc2626'], friends: [{ emoji: '🐉', name: 'Dex the Dragon' }, { emoji: '🦖', name: 'Rex the Dino' }] },
  { name: 'Garden Planet', emoji: '🌻', colors: ['#fef9c3', '#65a30d'], friends: [{ emoji: '🐝', name: 'Bea the Bee' }, { emoji: '🐞', name: 'Dot the Ladybird' }] },
  { name: 'Rainbow Planet', emoji: '🌈', colors: ['#ddd6fe', '#7c3aed'], friends: [{ emoji: '🦄', name: 'Uni the Unicorn' }, { emoji: '🦋', name: 'Flo the Butterfly' }] },
  { name: 'Star City', emoji: '⭐', colors: ['#fef3c7', '#f59e0b'], friends: [{ emoji: '🤖', name: 'Beep the Robot' }, { emoji: '👽', name: 'Zip the Alien' }] },
];

/** Rounds of questions between planets */
export const ROUNDS_PER_PLANET = 3;

export interface StoryProgress {
  /** 1, 2, 3, … */
  galaxy: number;
  /** Planets reached so far, over all galaxies */
  reached: number;
  /** The planet Pip is flying to now (an index into PLANETS) */
  target: number;
  /** How full the rocket's fuel is on the way to the target, 0–100 */
  fuelPercent: number;
  /** Rounds still to play before landing */
  roundsToGo: number;
  /** The friend waiting on the target planet */
  nextFriend: SpaceFriend;
}

/** The friend met on the nth planet reached (0 = the first); from galaxy 3 they come back shiny */
export const friendAt = (n: number): SpaceFriend & { shiny: boolean } => {
  const galaxy = Math.floor(n / PLANETS.length);
  const friend = PLANETS[n % PLANETS.length].friends[galaxy % 2];
  return { ...friend, shiny: galaxy >= 2 };
};

/**
 * Where Pip is, from how many questions the child has answered in all and how long a round is for them
 * (5 in Kindergarten, 10 in Grades 1–2).
 */
export const storyProgress = (questionsAnswered: number, roundSize: number): StoryProgress => {
  const perPlanet = Math.max(1, roundSize) * ROUNDS_PER_PLANET;
  const answered = Math.max(0, Math.floor(questionsAnswered || 0));
  const reached = Math.floor(answered / perPlanet);
  const fuel = answered % perPlanet;
  return {
    galaxy: Math.floor(reached / PLANETS.length) + 1,
    reached,
    target: reached % PLANETS.length,
    fuelPercent: Math.round((fuel / perPlanet) * 100),
    roundsToGo: Math.max(1, Math.ceil((perPlanet - fuel) / Math.max(1, roundSize))),
    nextFriend: friendAt(reached),
  };
};

/** What the map shows of a galaxy: each planet's state */
export const galaxyPlanets = (progress: StoryProgress): Array<{ planet: Planet; index: number; state: 'visited' | 'next' | 'ahead'; friend: SpaceFriend }> => {
  const firstOfGalaxy = (progress.galaxy - 1) * PLANETS.length;
  return PLANETS.map((planet, index) => ({
    planet,
    index,
    state: index < progress.target ? 'visited' : index === progress.target ? 'next' : 'ahead',
    friend: friendAt(firstOfGalaxy + index),
  }));
};

/** Every friend found so far, newest last (at most the first two galaxies' worth; shiny ones count once more) */
export const friendsFound = (reached: number): Array<SpaceFriend & { shiny: boolean }> =>
  Array.from({ length: Math.min(reached, PLANETS.length * 2) }, (_u, n) => friendAt(n));

/** "1 more round" / "3 more rounds" */
export const roundsInWords = (rounds: number): string => `${rounds} more ${rounds === 1 ? 'round' : 'rounds'}`;
